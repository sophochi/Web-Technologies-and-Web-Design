import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { getStaticDemoResponse } from '../src/js/api/staticDemo.js';

const db = JSON.parse(await readFile(
    new URL('../src/js/api/demo-data.json', import.meta.url),
    'utf8'
));

test('Public preview fixture preserves the 24 vacancies and 10 companies', async () =>
{
    const full = JSON.parse(await readFile(new URL('../api/db.json', import.meta.url), 'utf8'));
    assert.deepEqual(db.jobs, full.t9_jobs);
    assert.deepEqual(db.companies, full.t9_companies);
    assert.equal(db.jobs.length, 24);
    assert.equal(db.companies.length, 10);
});

test('Public preview supports pagination and API-style sorting', () =>
{
    const first = getStaticDemoResponse({
        method: 'get', url: '/jobs',
        params: { _page: 1, _limit: 6, _sort: 'date', _order: 'desc' }
    }, db);
    assert.equal(first.status, 200);
    assert.equal(first.data.length, 6);
    assert.equal(first.headers['x-total-count'], '24');

    const fourth = getStaticDemoResponse({
        method: 'get', url: '/jobs',
        params: { _page: 4, _limit: 6 }
    }, db);
    assert.equal(fourth.data.length, 6);
});

test('Public preview returns individual job and company details', () =>
{
    const job = getStaticDemoResponse({
        method: 'get', url: '/jobs/2'
    }, db);
    assert.equal(job.data.title, 'Frontend Developer');
    assert.equal(job.data.company, 'Rozetka');

    const company = getStaticDemoResponse({
        method: 'get', url: '/companies/2'
    }, db);
    assert.equal(company.data.name, 'Rozetka');
});

test('Public preview rejects writes instead of pretending to save user data', () =>
{
    for (const method of ['post', 'patch', 'delete'])
    {
        assert.throws(() => getStaticDemoResponse({
            method, url: '/applications', data: { email: 'test@example.invalid' }
        }, db), error => error.response?.status === 503);
    }
});

test('Public preview preserves 404 behavior for unknown routes and roles', () =>
{
    assert.throws(() => getStaticDemoResponse({ method: 'get', url: '/jobs/999' }, db),
        error => error.response?.status === 404);
    assert.throws(() => getStaticDemoResponse({ method: 'get', url: '/applications' }, db),
        error => error.response?.status === 404);
});

test('Public preview page notice is part of every generated EJS page', async () =>
{
    const head = await readFile(new URL('../src/partials/head.ejs', import.meta.url), 'utf8');
    assert.ok(head.includes('id="public-demo-notice"'));
    assert.match(head, /Saving likes and applications/);
});
