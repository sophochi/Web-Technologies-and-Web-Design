import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { RequestCache } from '../src/js/core/RequestCache.js';
import { HashRouter, parseJobsHash } from '../src/js/core/HashRouter.js';
import { AsyncState } from '../src/js/components/AsyncState.js';
import { ItemService } from '../src/js/api/ItemService.js';
import { ListView } from '../src/js/components/ListView.js';

function createClient()
{
    let requests = 0;

    return {
        get requests()
        {
            return requests;
        },
        async get(path)
        {
            requests += 1;
            if (path.endsWith('/1'))
            {
                return { data: { id: 1, title: 'Designer' } };
            }

            return {
                data: [{ id: 1 }],
                headers: { 'x-total-count': '1' }
            };
        },
        async post(path, data)
        {
            return { data: { id: 7, ...data } };
        },
        async patch(path, data)
        {
            return { data: { id: 1, ...data } };
        }
    };
}

test('GET responses are cached for the TTL and expire afterwards', async () =>
{
    let tick = 0;
    const cache = new RequestCache({ ttl: 60, now: () => tick });
    const client = createClient();
    const service = new ItemService('jobs', client, { cache });

    const first = await service.getById(1);
    const again = await service.getById(1);
    assert.deepEqual(first, again);
    assert.equal(client.requests, 1);

    tick = 59;
    await service.getById(1);
    assert.equal(client.requests, 1);

    tick = 60;
    await service.getById(1);
    assert.equal(client.requests, 2);
});

test('Same GET parameters are deduplicated and different parameters do not collide', async () =>
{
    const cache = new RequestCache();
    const client = createClient();
    const service = new ItemService('jobs', client, { cache });

    const [first, second] = await Promise.all([
        service.list({ page: 1, limit: 6 }),
        service.list({ page: 1, limit: 6 })
    ]);
    assert.deepEqual(first, second);
    assert.equal(client.requests, 1);

    await service.list({ page: 2, limit: 6 });
    assert.equal(client.requests, 2);
});

test('Rejections are not cached and can be retried', async () =>
{
    const cache = new RequestCache();
    let calls = 0;
    const client = {
        async get()
        {
            calls += 1;
            if (calls === 1) throw new Error('offline');
            return { data: { id: 1 } };
        }
    };
    const service = new ItemService('jobs', client, { cache });
    await assert.rejects(service.getById(1), /offline/);
    assert.deepEqual(await service.getById(1), { id: 1 });
    assert.equal(calls, 2);
});

test('A write invalidates stale item and list cache entries', async () =>
{
    const cache = new RequestCache();
    const client = createClient();
    const service = new ItemService('jobs', client, { cache });

    await service.getById(1);
    await service.list();
    await service.getById(1);
    assert.equal(client.requests, 2);

    await service.update(1, { likes: 8 });
    await service.getById(1);
    await service.list();
    assert.equal(client.requests, 4);

    await service.create({ title: 'New role' });
    await service.list();
    assert.equal(client.requests, 5);
});

test('Candidate applications never use the public GET cache', async () =>
{
    const cache = new RequestCache();
    const client = createClient();
    const service = new ItemService('applications', client, { cache });

    await service.list();
    await service.list();
    assert.equal(client.requests, 2);
});

test('Invalidated pending requests cannot repopulate the cache', async () =>
{
    const cache = new RequestCache();
    let release;
    const pending = new Promise(resolve => { release = resolve; });

    const old = cache.getOrLoad('jobs:item:1', () => pending);
    await Promise.resolve();
    cache.invalidatePrefix('jobs:');
    release('old');
    assert.equal(await old, 'old');

    let freshCalls = 0;
    assert.equal(await cache.getOrLoad('jobs:item:1', () =>
    {
        freshCalls += 1;
        return 'new';
    }), 'new');
    assert.equal(freshCalls, 1);
});

test('Jobs hash routes parse list, details and not-found', () =>
{
    assert.deepEqual(parseJobsHash(''), { name: 'list' });
    assert.deepEqual(parseJobsHash('#company-filter'), { name: 'list' });
    assert.deepEqual(parseJobsHash('#/jobs'), { name: 'list' });
    assert.deepEqual(parseJobsHash('#/jobs/2'), { name: 'details', id: 2 });
    assert.deepEqual(parseJobsHash('#/jobs/0'), { name: 'not-found' });
    assert.deepEqual(parseJobsHash('#/jobs/nope'), { name: 'not-found' });
    assert.deepEqual(parseJobsHash('#/unknown'), { name: 'not-found' });
});

test('HashRouter listens to hashchange, supports navigation and stops', () =>
{
    const listeners = new Map();
    const target = {
        location: { hash: '#/jobs' },
        addEventListener(name, callback) { listeners.set(name, callback); },
        removeEventListener(name, callback)
        {
            if (listeners.get(name) === callback) listeners.delete(name);
        }
    };
    const routes = [];
    const router = new HashRouter(route => routes.push(route), target);
    router.start();
    assert.deepEqual(routes[0], { name: 'list' });

    router.navigate('/jobs/8');
    listeners.get('hashchange')();
    assert.deepEqual(routes[1], { name: 'details', id: 8 });

    router.stop();
    assert.equal(listeners.has('hashchange'), false);
});

test('AsyncState renders loading/error/ready with retry and ARIA attributes', () =>
{
    function element()
    {
        return {
            hidden: false,
            textContent: '',
            attributes: {},
            setAttribute(name, value) { this.attributes[name] = value; }
        };
    }

    const status = element();
    const region = element();
    const retry = element();
    const state = new AsyncState(status, { region, retryButton: retry });

    state.loading('Fetching vacancies');
    assert.equal(region.attributes['aria-busy'], 'true');
    assert.equal(retry.hidden, true);
    assert.equal(status.textContent, 'Fetching vacancies');

    state.error('Service is offline');
    assert.equal(region.attributes['aria-busy'], 'false');
    assert.equal(retry.hidden, false);
    assert.equal(status.attributes['data-state'], 'error');

    state.ready();
    assert.equal(status.hidden, true);
    assert.equal(retry.hidden, true);

    state.empty('No results');
    assert.equal(status.textContent, 'No results');
    assert.equal(retry.hidden, true);
});

test('ListView supports hash links without changing default detail links', () =>
{
    class Element
    {
        constructor(tag)
        {
            this.tag = tag;
            this.children = [];
            this.attributes = {};
        }
        append(element) { this.children.push(element); }
        replaceChildren(...children) { this.children = children; }
        setAttribute(name, value) { this.attributes[name] = value; }
    }

    globalThis.document = {
        createElement: tag => new Element(tag),
        createDocumentFragment: () => new Element('fragment')
    };
    const root = new Element('ul');

    new ListView(root, { detailUrl: item => '#/jobs/' + item.id }).render([
        { id: 2, title: 'Developer', tags: [] }
    ]);

    const article = root.children[0].children[0].children[0];
    const link = article.children.find(child => child.tag === 'a');
    assert.equal(link.attributes.href, '#/jobs/2');
});

test('All pages expose retry controls and Jobs exposes its in-page route', async () =>
{
    for (const [page, expected] of [
        ['index.ejs', ['featured-status', 'featured-retry']],
        ['jobs.ejs', [
            'jobs-status', 'jobs-retry', 'jobs-route-detail',
            'route-detail-status', 'route-detail-retry', 'route-detail-apply'
        ]],
        ['job-details.ejs', ['details-status', 'details-retry']],
        ['apply.ejs', ['apply-role-status', 'apply-role-retry']]
    ])
    {
        const template = await readFile(
            new URL('../src/pages/' + page, import.meta.url),
            'utf8'
        );

        for (const id of expected)
        {
            assert.ok(template.includes('id="' + id + '"'), page + ': ' + id);
        }
    }
});
