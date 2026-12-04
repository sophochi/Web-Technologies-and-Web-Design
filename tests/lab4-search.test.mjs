import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
    JOBS_PER_PAGE,
    readJobsQuery,
    writeJobsQuery,
    filterAndSortJobs,
    paginateJobs
} from '../src/js/core/jobFilters.js';

const db = JSON.parse(await readFile(new URL('../api/db.json', import.meta.url), 'utf8'));
const jobs = db.t9_jobs;

test('Home search links and role-category links open with matching Jobs filters', () =>
{
    const search = readJobsQuery('?role=frontend&location=Kyiv');
    assert.equal(search.query, 'frontend');
    assert.equal(search.location, 'Kyiv');

    const role = readJobsQuery('?role=design');
    assert.deepEqual(role.categories, ['Design']);
    assert.equal(role.query, '');
});

test('URL parameters preserve combined filters, sorting and page number', () =>
{
    const selected = {
        query: 'designer', location: 'Kyiv', remote: true,
        categories: ['Design', 'Engineering'], juniorFriendly: true,
        companyId: '4', sort: 'salary-high', page: 3
    };
    assert.deepEqual(readJobsQuery('?' + writeJobsQuery(selected)), selected);
});

test('Search checks role titles, company names, descriptions and tags', () =>
{
    const byTitle = filterAndSortJobs(jobs, { ...readJobsQuery(''), query: 'Frontend' });
    const byCompany = filterAndSortJobs(jobs, { ...readJobsQuery(''), query: 'NoSanD NoGames' });
    const byTag = filterAndSortJobs(jobs, { ...readJobsQuery(''), query: 'Figma' });

    assert.ok(byTitle.some(item => item.id === 2));
    assert.deepEqual(byCompany.map(item => item.id), [1]);
    assert.ok(byTag.some(item => item.id === 1));
});

test('Combined category OR, remote and junior filters return correct jobs', () =>
{
    const state = {
        ...readJobsQuery(''),
        categories: ['Design', 'Engineering'],
        remote: true,
        juniorFriendly: true
    };
    const results = filterAndSortJobs(jobs, state);
    assert.deepEqual(results.map(job => job.id), [2, 6]);
});

test('Company and location filters work together', () =>
{
    const state = {
        ...readJobsQuery(''),
        companyId: '2',
        location: 'Kyiv'
    };
    assert.deepEqual(filterAndSortJobs(jobs, state).map(job => job.id), [2, 15]);
});

test('Sort applies to salary, newest, title and recommended order', () =>
{
    const base = readJobsQuery('');
    assert.deepEqual(filterAndSortJobs(jobs, base).slice(0, 3).map(job => job.id), [1, 2, 3]);
    assert.equal(filterAndSortJobs(jobs, { ...base, sort: 'newest' })[0].id, 24);
    assert.equal(filterAndSortJobs(jobs, { ...base, sort: 'salary-high' })[0].id, 17);
    assert.equal(filterAndSortJobs(jobs, { ...base, sort: 'salary-low' })[0].id, 24);
    assert.equal(filterAndSortJobs(jobs, { ...base, sort: 'title-asc' })[0].id, 5);
});

test('Paginator splits 24 vacancies into four pages of six', () =>
{
    const result = filterAndSortJobs(jobs, readJobsQuery(''));
    const third = paginateJobs(result, 3, JOBS_PER_PAGE);
    assert.equal(third.totalPages, 4);
    assert.equal(third.first, 13);
    assert.equal(third.last, 18);
    assert.equal(third.items.length, 6);
    assert.equal(paginateJobs(result, 100, JOBS_PER_PAGE).page, 4);
});

test('No results produce an empty state without invalid page numbers', () =>
{
    const result = filterAndSortJobs(jobs, { ...readJobsQuery(''), query: 'no-such-position-xyz' });
    const page = paginateJobs(result, 2);
    assert.equal(page.total, 0);
    assert.equal(page.totalPages, 0);
    assert.equal(page.page, 1);
    assert.deepEqual(page.items, []);
});

test('Jobs template wires search, filters, sorting and pagination', async () =>
{
    const template = await readFile(
        new URL('../src/pages/jobs.ejs', import.meta.url),
        'utf8'
    );

    for (const id of [
        'jobs-search-form', 'jobs-filter-form', 'jobs-role', 'jobs-location',
        'filter-remote', 'filter-design', 'filter-engineering', 'filter-product',
        'filter-junior', 'filter-newest', 'company', 'sort-order',
        'job-list', 'results-summary', 'jobs-pagination', 'clear-filters'
    ])
    {
        assert.ok(template.includes('id="' + id + '"'), 'Missing element: ' + id);
    }

    assert.ok(template.includes('src="../src/js/pages/jobs.js"'));
});
