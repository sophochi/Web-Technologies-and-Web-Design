import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { renderJobDetails } from '../src/js/pages/job-details.js';

class FakeElement
{
    constructor(tag = 'span')
    {
        this.tag = tag;
        this.textContent = '';
        this.children = [];
        this.attributes = {};
        this.hidden = true;
        this.href = '';
    }

    append(element)
    {
        this.children.push(element);
    }

    replaceChildren(...elements)
    {
        this.children = elements;
    }

    setAttribute(key, value)
    {
        this.attributes[key] = String(value);
    }

    removeAttribute(key)
    {
        delete this.attributes[key];
    }

    remove()
    {
        this.removed = true;
    }
}

test('All three EJS pages reference their API entry points', async () =>
{
    for (const [page, entry, status, list] of [
        ['index.ejs', 'home.js', 'featured-status', 'featured-job-list'],
        ['jobs.ejs', 'jobs.js', 'jobs-status', 'job-list'],
        ['job-details.ejs', 'job-details.js', 'details-status', 'details-article']
    ])
    {
        const template = await readFile(
            new URL('../src/pages/' + page, import.meta.url),
            'utf8'
        );

        assert.match(template, new RegExp('src="../src/js/pages/' + entry.replace('.', '\\.') + '"'));
        assert.ok(template.includes('id="' + status + '"'));
        assert.ok(template.includes('id="' + list + '"'));
    }
});

test('The job detail template does not embed a hard-coded job', async () =>
{
    const template = await readFile(
        new URL('../src/pages/job-details.ejs', import.meta.url),
        'utf8'
    );

    assert.ok(!template.includes('selectedJob'));
    assert.match(template, /<article[^>]+hidden/);
    assert.ok(template.includes('id="detail-apply"'));
});

test('renderJobDetails maps API fields and job ID into the DOM', () =>
{
    const ids = [
        'detail-company-name', 'detail-title', 'detail-description',
        'detail-salary', 'detail-work-mode', 'detail-location',
        'detail-tags', 'detail-responsibilities', 'detail-skills',
        'detail-highlights', 'detail-featured', 'detail-date-posted',
        'detail-employment-type', 'detail-currency', 'detail-salary-min',
        'detail-salary-max', 'detail-remote-meta', 'detail-apply'
    ];
    const elements = new Map(ids.map(id => [id, new FakeElement()]));
    const descriptionMeta = new FakeElement('meta');

    globalThis.document = {
        title: '',
        getElementById(id)
        {
            return elements.get(id);
        },
        createElement(tag)
        {
            return new FakeElement(tag);
        },
        createDocumentFragment()
        {
            return new FakeElement('fragment');
        },
        querySelector(selector)
        {
            return selector === 'meta[name="description"]' ? descriptionMeta : null;
        }
    };

    renderJobDetails({
        id: 8,
        title: 'UX Researcher',
        company: 'PixelNest Studio',
        workMode: 'On-site',
        employmentType: 'Full-time',
        level: 'Mid-level',
        location: 'Kyiv / On-site',
        description: 'Interview customers.',
        responsibilities: ['Plan sessions', 'Share findings'],
        tags: ['Design', 'Research'],
        salaryLabel: '$58k–82k',
        salaryMin: 58000,
        salaryMax: 82000,
        currency: 'USD',
        featured: false,
        posted: '2026-11-14'
    });

    assert.equal(elements.get('detail-title').textContent, 'UX Researcher');
    assert.equal(elements.get('detail-company-name').textContent, 'PixelNest Studio');
    assert.equal(elements.get('detail-salary').textContent, '$58k–82k');
    assert.equal(elements.get('detail-apply').href, './apply.html?jobId=8');
    assert.equal(elements.get('detail-featured').hidden, true);
    assert.equal(elements.get('detail-remote-meta').removed, true);
    assert.equal(elements.get('detail-responsibilities').children[0].children.length, 2);
    assert.equal(elements.get('detail-skills').children[0].children.length, 2);
    assert.equal(elements.get('detail-salary-min').attributes.content, '58000');
    assert.equal(globalThis.document.title, 'UX Researcher — JOBLY');
    assert.equal(descriptionMeta.attributes.content, 'Interview customers.');
});
