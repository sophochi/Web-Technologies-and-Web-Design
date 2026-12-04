// Exercise real json-server HTTP routes with an isolated in-memory database.
// No candidate records or like counters are written to api/db.json.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import jsonServer from 'json-server';
import topic9Routes from '../api/topic9-routes.cjs';

const root = resolve(import.meta.dirname, '..');
const databasePath = resolve(root, 'api/db.json');
const routesPath = resolve(root, 'api/routes.json');
const originalBytes = await readFile(databasePath, 'utf8');
const database = JSON.parse(originalBytes);
const routes = JSON.parse(await readFile(routesPath, 'utf8'));

const app = jsonServer.create();
app.use(jsonServer.defaults({ logger: false }));
app.use(topic9Routes);
app.use(jsonServer.rewriter(routes));
app.use(jsonServer.bodyParser);
app.use(jsonServer.router(database));

let listener;

try
{
    listener = await new Promise((resolveServer, reject) =>
    {
        const httpServer = app.listen(0, '127.0.0.1', () => resolveServer(httpServer));
        httpServer.once('error', reject);
    });

    const base = 'http://127.0.0.1:' + listener.address().port + '/topic9';

    // Real pagination, API route rewriting, and GET of a single job.
    const page = await fetch(base + '/jobs?_page=1&_limit=6');
    assert.equal(page.status, 200, 'List endpoint must return HTTP 200');
    assert.equal((await page.json()).length, 6, 'Six jobs per API page');
    assert.equal(Number(page.headers.get('x-total-count')), 24);

    const detail = await fetch(base + '/jobs/1');
    assert.equal(detail.status, 200);
    const original = await detail.json();
    assert.equal(original.id, 1);
    assert.ok(Number.isSafeInteger(original.likes));

    const companies = await fetch(base + '/companies');
    assert.equal(companies.status, 200);
    assert.equal((await companies.json()).length, 10);

    // PATCH: persisted optimistic-like fields can be read back.
    const update = {
        likes: original.likes + (original.liked ? -1 : 1),
        liked: !original.liked
    };
    const patch = await fetch(base + '/jobs/1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update)
    });
    assert.equal(patch.status, 200);
    const patched = await patch.json();
    assert.equal(patched.likes, update.likes);
    assert.equal(patched.liked, update.liked);

    const saved = await (await fetch(base + '/jobs/1')).json();
    assert.equal(saved.likes, update.likes);
    assert.equal(saved.liked, update.liked);

    // POST: send only a fictitious application.
    const candidate = {
        jobId: 1,
        firstName: 'Test',
        lastName: 'Applicant',
        name: 'Test Applicant',
        email: 'lab4-smoke@example.invalid',
        portfolio: '',
        cvUrl: '',
        message: 'A fictional application for the automated API smoke test.',
        status: 'submitted',
        date: '2026-12-04',
        submittedAt: '2026-12-04T00:00:00Z'
    };
    const created = await fetch(base + '/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(candidate)
    });
    assert.equal(created.status, 201);
    const application = await created.json();
    assert.ok(application.id !== undefined && application.id !== null);
    assert.equal(application.jobId, 1);

    const persisted = await (await fetch(base + '/applications/' + application.id)).json();
    assert.equal(persisted.email, candidate.email);

    // No test changes may be written back to the real repository file.
    assert.equal(await readFile(databasePath, 'utf8'), originalBytes);
    console.log('API smoke OK: GET (list/details/companies), PATCH and POST; source db.json unchanged.');
}
finally
{
    if (listener)
    {
        listener.closeAllConnections?.();
        await new Promise((resolveClose, reject) =>
        {
            listener.close(error => error ? reject(error) : resolveClose());
        });
    }
}
