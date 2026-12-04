import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { OptimisticLikes } from '../src/js/core/OptimisticLikes.js';
import { ListView } from '../src/js/components/ListView.js';

function deferred()
{
    let resolve;
    let reject;
    const promise = new Promise((yes, no) =>
    {
        resolve = yes;
        reject = no;
    });

    return { promise, resolve, reject };
}

function sampleJob(overrides = {})
{
    return {
        id: 2,
        title: 'Frontend Developer',
        likes: 9,
        liked: false,
        tags: [],
        ...overrides
    };
}

test('Like increments immediately, PATCH persists only likes and liked, then unlocks', async () =>
{
    const pending = deferred();
    const calls = [];
    const snapshots = [];
    const events = [];
    const job = sampleJob();

    const likes = new OptimisticLikes({
        update(id, payload)
        {
            calls.push({ id, payload });
            return pending.promise;
        }
    }, {
        onChange: item => snapshots.push({
            likes: item.likes,
            liked: item.liked,
            pending: item.likePending
        }),
        onSuccess: () => events.push('success'),
        onError: () => events.push('error')
    });

    const result = likes.toggle(job);
    assert.equal(job.likes, 10);
    assert.equal(job.liked, true);
    assert.equal(job.likePending, true);
    assert.deepEqual(calls, [{
        id: 2,
        payload: { likes: 10, liked: true }
    }]);
    assert.deepEqual(snapshots[0], { likes: 10, liked: true, pending: true });

    pending.resolve({ id: 2, likes: 10, liked: true });
    assert.equal(await result, true);
    assert.equal(job.likePending, false);
    assert.deepEqual(events, ['success']);
    assert.deepEqual(snapshots[1], { likes: 10, liked: true, pending: false });
});

test('Failed PATCH rolls back both values, unlocks the button and signals failure', async () =>
{
    const pending = deferred();
    const job = sampleJob();
    const events = [];

    const likes = new OptimisticLikes({
        update: () => pending.promise
    }, {
        onChange: item => events.push([item.likes, item.liked, item.likePending]),
        onError: (_item, error) => events.push(error.message)
    });

    const result = likes.toggle(job);
    assert.equal(job.likes, 10);
    assert.equal(job.liked, true);
    assert.equal(job.likePending, true);

    pending.reject(new Error('Network disconnected'));
    assert.equal(await result, false);
    assert.equal(job.likes, 9);
    assert.equal(job.liked, false);
    assert.equal(job.likePending, false);
    assert.deepEqual(events, [
        [10, true, true],
        'Network disconnected',
        [9, false, false]
    ]);
});

test('Clicking an already liked vacancy removes exactly one like', async () =>
{
    const job = sampleJob({ likes: 7, liked: true });
    let sent;
    const likes = new OptimisticLikes({
        async update(id, payload)
        {
            sent = { id, payload };
            return { id, ...payload };
        }
    });

    assert.equal(await likes.toggle(job), true);
    assert.deepEqual(sent, {
        id: 2,
        payload: { likes: 6, liked: false }
    });
    assert.equal(job.likes, 6);
    assert.equal(job.liked, false);
});

test('Rapid duplicate clicks for the same vacancy issue just one request', async () =>
{
    const pending = deferred();
    const job = sampleJob();
    let requests = 0;
    const likes = new OptimisticLikes({
        update()
        {
            requests += 1;
            return pending.promise;
        }
    });

    const first = likes.toggle(job);
    const second = likes.toggle(job);

    assert.equal(await second, false);
    assert.equal(requests, 1);
    assert.equal(job.likes, 10);

    pending.resolve({ id: 2, likes: 10, liked: true });
    assert.equal(await first, true);
});

test('Rollback also works when removing a previously stored like', async () =>
{
    const job = sampleJob({ likes: 1, liked: true });
    const likes = new OptimisticLikes({
        async update() { throw new Error('Server error'); }
    });

    const result = likes.toggle(job);
    assert.equal(job.likes, 0);
    assert.equal(job.liked, false);
    assert.equal(await result, false);
    assert.equal(job.likes, 1);
    assert.equal(job.liked, true);
});

test('Inconsistent server response is treated as a failed save', async () =>
{
    const job = sampleJob();
    const likes = new OptimisticLikes({
        async update() { return { id: 2, likes: 9, liked: false }; }
    });

    assert.equal(await likes.toggle(job), false);
    assert.equal(job.likes, 9);
    assert.equal(job.liked, false);
    assert.equal(job.likePending, false);
});

test('Invalid job identifiers and malformed like counters are rejected', async () =>
{
    const likes = new OptimisticLikes({
        async update() { throw Error('Not called'); }
    });

    await assert.rejects(likes.toggle(sampleJob({ id: 0 })), RangeError);
    await assert.rejects(likes.toggle(sampleJob({ likes: -1 })), TypeError);
    await assert.rejects(likes.toggle(sampleJob({ liked: 'false' })), TypeError);
    assert.throws(() => new OptimisticLikes({}), TypeError);
});

test('Existing json-server dataset contains 24 valid like records', async () =>
{
    const db = JSON.parse(await readFile(new URL('../api/db.json', import.meta.url), 'utf8'));
    assert.equal(db.t9_jobs.length, 24);

    for (const job of db.t9_jobs)
    {
        assert.ok(Number.isSafeInteger(job.likes) && job.likes >= 0, job.title);
        assert.equal(typeof job.liked, 'boolean', job.title);
    }
});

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

    append(child) { this.children.push(child); }
    replaceChildren(...children) { this.children = children; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    addEventListener(name, callback) { this.listeners[name] = callback; }
}

test('ListView buttons reflect optimistic, confirmed and restored values', async () =>
{
    globalThis.document = {
        createElement: name => new FakeElement(name),
        createDocumentFragment: () => new FakeElement('fragment')
    };

    const job = sampleJob();
    const root = new FakeElement('ul');
    const pending = deferred();
    const finished = deferred();
    let requests = 0;
    const view = new ListView(root, { onLike: item => void controller.toggle(item) });
    const controller = new OptimisticLikes({
        update()
        {
            requests += 1;
            return pending.promise;
        }
    }, {
        onChange: item => view.updateLike(item),
        onSettled: () => finished.resolve()
    });

    view.render([job]);
    const button = view.likeButtons.get(2);
    assert.equal(button.textContent, 'Like (9)');
    assert.equal(button.disabled, false);
    assert.equal(button.attributes['aria-pressed'], 'false');

    button.listeners.click();
    assert.equal(button.textContent, 'Unlike (10)');
    assert.equal(button.attributes['aria-pressed'], 'true');
    assert.equal(button.attributes['aria-busy'], 'true');
    assert.equal(button.disabled, true);

    button.listeners.click();
    assert.equal(requests, 1);

    pending.reject(new Error('Failed'));
    await finished.promise;

    assert.equal(button.textContent, 'Like (9)');
    assert.equal(button.attributes['aria-pressed'], 'false');
    assert.equal(button.attributes['aria-busy'], 'false');
    assert.equal(button.disabled, false);
});

test('Home and Jobs templates include accessible reaction feedback containers', async () =>
{
    for (const [filename, expectedId] of [
        ['index.ejs', 'featured-like-status'],
        ['jobs.ejs', 'jobs-like-status']
    ])
    {
        const source = await readFile(
            new URL('../src/pages/' + filename, import.meta.url),
            'utf8'
        );

        assert.ok(source.includes('id="' + expectedId + '"'));
        assert.match(source, new RegExp('id="' + expectedId + '"[^>]*aria-live="polite"'));
    }
});
