// Isolated HTTP smoke test for the real json-server CLI.
// It uses a temporary copy of db.json and never edits the source database.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import process from 'node:process';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const databasePath = resolve(root, 'api/db.json');
const routePath = resolve(root, 'api/routes.json');
const tempDir = await mkdtemp(join(tmpdir(), 'jobly-lab4-api-'));
const tempDatabase = join(tempDir, 'db.json');

async function getFreePort()
{
    const server = createServer();

    await new Promise((accept, reject) =>
    {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', accept);
    });

    const port = server.address().port;
    await new Promise((accept, reject) => server.close(error => error ? reject(error) : accept()));
    return port;
}

function checkEqual(actual, expected, label)
{
    assert.deepEqual(actual, expected, label);
}

let server;
let serverError = '';
let serverLog = '';
let lastHttpStatus = '';
let spawnError = null;

try
{
    await copyFile(databasePath, tempDatabase);

    const port = await getFreePort();
    const base = 'http://127.0.0.1:' + port + '/topic9';
    const cli = resolve(root, 'node_modules/json-server/lib/cli/bin.js');

    server = spawn(process.execPath, [
        cli, '--watch', tempDatabase, '--routes', routePath,
        '--port', String(port), '--host', '127.0.0.1'
    ], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });

    server.stdout.on('data', data => { serverLog += String(data).slice(0, 1000); });

    server.on('error', error => { spawnError = error; });
    server.stderr.on('data', data => { serverError += String(data).slice(0, 1000); });

    let ready = false;

    for (let attempt = 0; attempt < 150; attempt += 1)
    {
        if (spawnError || server.exitCode !== null)
        {
            throw new Error('json-server exited before startup: ' + (spawnError || serverError));
        }

        try
        {
            const response = await fetch('http://127.0.0.1:' + port + '/t9_jobs?_limit=1', {
                signal: globalThis.AbortSignal.timeout(600)
            });

            lastHttpStatus = String(response.status);

            if (response.ok)
            {
                ready = true;
                break;
            }
        }
        catch
        {
            // Poll only while this isolated local server is starting.
        }

        await delay(200);
    }

    assert.ok(ready, 'json-server did not start. Last HTTP status: ' + lastHttpStatus
        + '. stdout: ' + serverLog + '. stderr: ' + serverError);

    // 1. GET: actual pagination, metadata, and routes.
    const page = await fetch(base + '/jobs?_page=1&_limit=6');
    assert.equal(page.status, 200);
    const jobs = await page.json();
    assert.equal(jobs.length, 6);
    assert.equal(Number(page.headers.get('x-total-count')), 24);

    const detail = await fetch(base + '/jobs/1');
    assert.equal(detail.status, 200);
    const original = await detail.json();
    assert.equal(original.id, 1);
    assert.equal(typeof original.likes, 'number');

    const companies = await fetch(base + '/companies');
    assert.equal(companies.status, 200);
    assert.equal((await companies.json()).length, 10);

    // 2. PATCH: optimistic Like server contract and read-after-write.
    const patchPayload = {
        likes: original.likes + (original.liked ? -1 : 1),
        liked: !original.liked
    };
    const patch = await fetch(base + '/jobs/1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchPayload)
    });
    assert.equal(patch.status, 200);
    const patched = await patch.json();
    checkEqual({ likes: patched.likes, liked: patched.liked }, patchPayload, 'PATCH response');

    const updated = await (await fetch(base + '/jobs/1')).json();
    checkEqual({ likes: updated.likes, liked: updated.liked }, patchPayload, 'PATCH persisted');

    // 3. POST: a fictitious candidate goes into the temporary database.
    const candidate = {
        jobId: 1,
        firstName: 'Test',
        lastName: 'Applicant',
        name: 'Test Applicant',
        email: 'lab4-smoke@example.invalid',
        portfolio: '',
        cvUrl: '',
        message: 'Test message for isolated API smoke test.',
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
    assert.ok(Number.isSafeInteger(application.id) && application.id > 0);
    checkEqual(application.jobId, 1, 'POST jobId');

    const persisted = await (await fetch(base + '/applications/' + application.id)).json();
    checkEqual(persisted.email, candidate.email, 'POST persisted');

    // Confirm the original database bytes are untouched.
    const initial = JSON.parse(await readFile(databasePath, 'utf8'));
    assert.equal(initial.t9_jobs[0].likes, original.likes);
    assert.equal(initial.t9_jobs[0].liked, original.liked);
    assert.ok(!initial.t9_applications.some(item => item.email === candidate.email));

    console.log('API smoke OK: GET pages/companies/details, PATCH likes, POST application; source db.json unchanged.');
}
finally
{
    if (server)
    {
        // A watcher may ignore a graceful signal and keep CI alive.
        // Force-stop only the isolated test backend, never the user's server.
        server.kill('SIGKILL');
        server.stdout?.destroy();
        server.stderr?.destroy();
    }

    await rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
