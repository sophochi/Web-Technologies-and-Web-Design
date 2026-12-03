import assert from 'node:assert/strict';
import test from 'node:test';

import { ItemService } from '../src/js/api/ItemService.js';
import { ListView } from '../src/js/components/ListView.js';
import { Paginator } from '../src/js/components/Paginator.js';

class FakeElement
{
    constructor(tag)
    {
        this.tag = tag;
        this.children = [];
        this.attributes = {};
        this.listeners = {};
        this.textContent = '';
        this.disabled = false;
    }

    append(child)
    {
        this.children.push(child);
    }

    replaceChildren(...children)
    {
        this.children = children;
    }

    setAttribute(name, value)
    {
        this.attributes[name] = value;
    }

    addEventListener(name, callback)
    {
        this.listeners[name] = callback;
    }
}

globalThis.document = {
    createElement: (tag) => new FakeElement(tag),
    createDocumentFragment: () => new FakeElement('fragment')
};

test('ItemService requests paginated and filtered jobs', async () =>
{
    let request;
    const client = {
        async get(path, options)
        {
            request = { path, options };
            return {
                data: [{ id: 1, title: 'Senior Product Designer' }],
                headers: { 'x-total-count': '24' }
            };
        }
    };
    const service = new ItemService('jobs', client);
    const result = await service.list({
        page: 2,
        limit: 6,
        query: 'designer',
        filters: { workMode: 'Remote', juniorFriendly: false },
        sortBy: 'salaryMin',
        order: 'asc'
    });

    assert.equal(request.path, '/jobs');
    assert.deepEqual(request.options.params, {
        _page: 2,
        _limit: 6,
        q: 'designer',
        _sort: 'salaryMin',
        _order: 'asc',
        workMode: 'Remote',
        juniorFriendly: false
    });
    assert.equal(result.totalPages, 4);
    assert.equal(result.total, 24);
    assert.equal(result.items[0].id, 1);
});

test('ItemService supports reading, creating and patching an item', async () =>
{
    const calls = [];
    const client = {
        async get(url)
        {
            calls.push(['GET', url]);
            return { data: { id: 3 } };
        },
        async post(url, body)
        {
            calls.push(['POST', url, body]);
            return { data: { id: 9, ...body } };
        },
        async patch(url, body)
        {
            calls.push(['PATCH', url, body]);
            return { data: { id: 3, ...body } };
        }
    };
    const jobs = new ItemService('jobs', client);
    const applications = new ItemService('applications', client);

    assert.deepEqual(await jobs.getById(3), { id: 3 });
    assert.deepEqual(await jobs.update(3, { likes: 4 }), { id: 3, likes: 4 });
    assert.deepEqual(
        await applications.create({ jobId: 3 }),
        { id: 9, jobId: 3 }
    );
    assert.deepEqual(calls, [
        ['GET', '/jobs/3'],
        ['PATCH', '/jobs/3', { likes: 4 }],
        ['POST', '/applications', { jobId: 3 }]
    ]);
});

test('ItemService rejects invalid pagination or filters', async () =>
{
    const service = new ItemService('jobs', { get: async () => ({ data: [] }) });
    await assert.rejects(() => service.list({ page: 0 }), RangeError);
    await assert.rejects(() => service.list({ filters: { wrong: true } }), RangeError);
    await assert.rejects(() => service.getById('not-a-number'), RangeError);
});

test('ListView renders a DOM job card with a numeric detail link', () =>
{
    const container = new FakeElement('ul');
    const view = new ListView(container);

    view.render([{
        id: 1,
        title: 'Senior Product Designer',
        company: 'NoSanD NoGames',
        featured: true,
        posted: '2026-11-01',
        tags: ['Design', 'Remote'],
        salaryLabel: '$80k–120k'
    }]);

    const article = container.children[0].children[0].children[0];
    assert.equal(article.tag, 'article');
    assert.equal(article.children.find(x => x.tag === 'a').attributes.href, './job-details.html?id=1');
    assert.equal(article.children.find(x => x.tag === 'ul').children.length, 2);
});

test('ListView displays an empty state', () =>
{
    const container = new FakeElement('ul');
    new ListView(container).render([]);
    const empty = container.children[0].children[0];
    assert.equal(empty.textContent, 'No jobs found.');
});

test('Paginator renders accessible controls and invokes its callback', () =>
{
    const container = new FakeElement('div');
    let selected = null;
    const paginator = new Paginator(container, page => { selected = page; });

    paginator.render({ page: 2, totalPages: 4 });
    const nav = container.children[0];
    assert.equal(nav.tag, 'nav');
    assert.equal(nav.attributes['aria-label'], 'Job results pages');
    assert.equal(nav.children.length, 6);
    assert.equal(nav.children[2].attributes['aria-current'], 'page');
    assert.equal(nav.children[2].disabled, true);

    nav.children[5].listeners.click();
    assert.equal(selected, 3);
    paginator.render({ page: 1, totalPages: 1 });
    assert.equal(container.children.length, 0);
});
