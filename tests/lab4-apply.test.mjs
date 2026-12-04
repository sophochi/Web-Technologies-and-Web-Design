import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
    buildApplicationPayload,
    validateApplication,
    submitApplication
} from '../src/js/core/applicationValidation.js';
import { initializeApplyPage } from '../src/js/pages/apply.js';

const demo = {
    firstName: '  Alex  ',
    lastName: ' Example ',
    email: ' alex@example.com ',
    portfolio: 'https://example.com/work',
    message: 'I built several accessible web pages for coursework.'
};

test('Apply validation trims fields and accepts valid demo data', () =>
{
    const checked = validateApplication(demo);
    assert.equal(checked.valid, true);
    assert.deepEqual(checked.errors, {});
    assert.equal(checked.values.firstName, 'Alex');
    assert.equal(checked.values.email, 'alex@example.com');
});

test('Apply validates names, email, portfolio and message', () =>
{
    const checked = validateApplication({
        ...demo,
        firstName: ' ',
        lastName: 'A',
        email: 'not-an-email',
        portfolio: 'javascript:alert(1)',
        message: 'Too short'
    });

    assert.equal(checked.valid, false);
    assert.deepEqual(Object.keys(checked.errors).sort(), [
        'email', 'firstName', 'lastName', 'message', 'portfolio'
    ]);

    assert.equal(validateApplication({ ...demo, portfolio: '' }).valid, true);
    assert.equal(validateApplication({ ...demo, portfolio: 'http://example.org' }).valid, true);
    assert.equal(validateApplication({ ...demo, email: 'a'.repeat(254) }).valid, false);
    assert.equal(validateApplication({ ...demo, message: 'a'.repeat(2001) }).valid, false);
});

test('Apply creates a payload compatible with t9_applications records', () =>
{
    const payload = buildApplicationPayload(2, demo, new Date('2026-12-04T12:34:56Z'));
    assert.deepEqual(payload, {
        jobId: 2,
        firstName: 'Alex',
        lastName: 'Example',
        name: 'Alex Example',
        email: 'alex@example.com',
        portfolio: 'https://example.com/work',
        cvUrl: 'https://example.com/work',
        message: 'I built several accessible web pages for coursework.',
        status: 'submitted',
        date: '2026-12-04',
        submittedAt: '2026-12-04T12:34:56.000Z'
    });
    assert.throws(() => buildApplicationPayload(0, demo), RangeError);
});

test('Apply sends through ItemService.create and rejects invalid forms before POST', async () =>
{
    const sent = [];
    const service = {
        async create(value)
        {
            sent.push(value);
            return { id: 3, ...value };
        }
    };
    await assert.rejects(
        submitApplication(service, 2, { ...demo, email: 'wrong' }),
        RangeError
    );
    assert.equal(sent.length, 0);
    const result = await submitApplication(service, 2, demo, new Date('2026-12-04T12:34:56Z'));
    assert.equal(result.id, 3);
    assert.equal(sent[0].jobId, 2);
});

test('Apply EJS has a live form, accessible error fields and an API entry point', async () =>
{
    const template = await readFile(new URL('../src/pages/apply.ejs', import.meta.url), 'utf8');
    assert.ok(!template.includes('selectedJob'));
    assert.ok(template.includes('id="application-form"'));
    assert.ok(template.includes('id="application-submit"'));
    assert.ok(template.includes('method="post"'));
    assert.ok(!template.includes('novalidate'));
    assert.match(template, /<main class="apply-page">[\s\S]*<div class="apply-layout">/);
    assert.ok(template.includes('src="../src/js/pages/apply.js"'));

    const script = await readFile(new URL('../src/js/pages/apply.js', import.meta.url), 'utf8');
    assert.match(script, /form\.addEventListener\('invalid'/);

    for (const name of ['firstName', 'lastName', 'email', 'portfolio', 'message'])
    {
        assert.ok(template.includes('name="' + name + '"'));
        assert.ok(template.includes('id="' + name + '-error"'));
        assert.ok(template.includes('aria-describedby="' + name + '-error"'));
    }

    for (const id of ['application-status', 'application-success', 'apply-role-status'])
    {
        assert.ok(template.includes('id="' + id + '"'));
    }
});

class FakeElement
{
    constructor()
    {
        this.value = '';
        this.textContent = '';
        this.hidden = false;
        this.disabled = false;
        this.attributes = {};
        this.listeners = {};
        this.children = [];
        this.href = '';
        this.focused = false;
    }

    setAttribute(key, value)
    {
        this.attributes[key] = String(value);
    }

    removeAttribute(key)
    {
        delete this.attributes[key];
    }

    getAttribute(key)
    {
        return this.attributes[key] ?? null;
    }

    addEventListener(name, callback)
    {
        this.listeners[name] = callback;
    }

    append(element)
    {
        this.children.push(element);
    }

    replaceChildren(...children)
    {
        this.children = children;
    }

    focus()
    {
        this.focused = true;
    }
}

const ids = [
    'application-form', 'application-submit', 'apply-role-status',
    'application-status', 'application-success',
    'apply-hero-title', 'apply-hero-meta', 'summary-title',
    'apply-summary-meta', 'apply-summary-company', 'apply-summary-type',
    'apply-summary-location', 'apply-summary-pay', 'apply-view-role',
    'apply-summary-tags',
    'firstName-error', 'lastName-error', 'email-error',
    'portfolio-error', 'message-error'
];

function setupDom(query = '?jobId=2')
{
    const elements = new Map(ids.map(id => [id, new FakeElement()]));
    const inputs = new Map();

    for (const [name, value] of Object.entries(demo))
    {
        const input = new FakeElement();
        input.value = value;
        inputs.set(name, input);
    }

    elements.get('application-form').elements = {
        namedItem: name => inputs.get(name)
    };

    const description = new FakeElement();

    globalThis.document = {
        title: '',
        getElementById: id => elements.get(id),
        createElement: () => new FakeElement(),
        createDocumentFragment: () => new FakeElement(),
        querySelector: selector => selector === 'meta[name="description"]' ? description : null
    };

    globalThis.window = {
        location: { search: query }
    };

    return { elements, inputs, description };
}

const job = {
    id: 2,
    title: 'Frontend Developer',
    company: 'Rozetka',
    workMode: 'Remote',
    employmentType: 'Full-time',
    location: 'Kyiv / Remote',
    salaryLabel: '$70k–100k',
    tags: ['Engineering', 'JavaScript']
};

const submitEvent = { preventDefault() {} };

test('Apply loads selected job, posts data once and shows confirmation', async () =>
{
    const { elements } = setupDom('?jobId=2');
    const sent = [];

    await initializeApplyPage({
        jobService: { async getById(id) { assert.equal(id, 2); return job; } },
        applicationService: {
            async create(payload)
            {
                sent.push(payload);
                return { id: 101, ...payload };
            }
        }
    });

    assert.equal(elements.get('application-submit').disabled, false);
    assert.equal(elements.get('apply-hero-title').textContent, 'Frontend Developer');
    assert.equal(elements.get('apply-view-role').href, './job-details.html?id=2');

    const form = elements.get('application-form');
    await form.listeners.submit(submitEvent);
    await form.listeners.submit(submitEvent);

    assert.equal(sent.length, 1);
    assert.equal(sent[0].jobId, 2);
    assert.equal(form.hidden, true);
    assert.equal(elements.get('application-success').hidden, false);
    assert.match(elements.get('application-success').textContent, /Reference #101/);
});

test('Apply invalid fields block POST and focus the first invalid input', async () =>
{
    const { elements, inputs } = setupDom();
    inputs.get('firstName').value = ' ';
    let requests = 0;

    await initializeApplyPage({
        jobService: { async getById() { return job; } },
        applicationService: { async create() { requests += 1; } }
    });

    await elements.get('application-form').listeners.submit(submitEvent);

    assert.equal(requests, 0);
    assert.equal(inputs.get('firstName').attributes['aria-invalid'], 'true');
    assert.equal(inputs.get('firstName').focused, true);
    assert.match(elements.get('application-status').textContent, /Correct/);
});

test('Apply re-enables submission after a failed request', async () =>
{
    const { elements } = setupDom();

    await initializeApplyPage({
        jobService: { async getById() { return job; } },
        applicationService: {
            async create() { throw new Error('Connection refused'); }
        }
    });

    await elements.get('application-form').listeners.submit(submitEvent);

    assert.equal(elements.get('application-submit').disabled, false);
    assert.equal(elements.get('application-form').hidden, false);
    assert.match(elements.get('application-status').textContent, /could not be sent/);
});

test('Apply rejects a missing or invalid job without enabling POST', async () =>
{
    const { elements } = setupDom('?jobId=not-a-number');
    let requested = false;

    await initializeApplyPage({
        jobService: { async getById() { requested = true; } },
        applicationService: { async create() { throw Error('Never reached'); } }
    });

    assert.equal(requested, false);
    assert.equal(elements.get('application-submit').disabled, true);
    assert.match(elements.get('apply-role-status').textContent, /Invalid job ID/);
});
