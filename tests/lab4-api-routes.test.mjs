import assert from 'node:assert/strict';
import test from 'node:test';
import topic9Routes from '../api/topic9-routes.cjs';

function rewrite(url)
{
    const req = { url };
    let nextCalled = 0;
    topic9Routes(req, {}, () => { nextCalled += 1; });
    assert.equal(nextCalled, 1);
    return req.url;
}

test('JOBLY list and detail routes retain query parameters', () =>
{
    assert.equal(rewrite('/topic9/jobs?_page=2&_limit=6'), '/t9_jobs?_page=2&_limit=6');
    assert.equal(rewrite('/topic9/jobs/2'), '/t9_jobs/2');
    assert.equal(rewrite('/topic9/companies/3'), '/t9_companies/3');
    assert.equal(rewrite('/topic9/applications'), '/t9_applications');
    assert.equal(rewrite('/topic9/applications/9'), '/t9_applications/9');
});

test('Nested application resource maps job ID to filter', () =>
{
    assert.equal(rewrite('/topic9/jobs/2/applications'), '/t9_applications?jobId=2');
    assert.equal(rewrite('/topic9/jobs/2/applications?_sort=date'),
        '/t9_applications?jobId=2&_sort=date');
});

test('Unrelated and invalid resource routes pass through unchanged', () =>
{
    assert.equal(rewrite('/topic8/markets?_limit=2'), '/topic8/markets?_limit=2');
    assert.equal(rewrite('/topic9/unknown'), '/topic9/unknown');
    assert.equal(rewrite('/topic9/jobs/foo'), '/topic9/jobs/foo');
});
