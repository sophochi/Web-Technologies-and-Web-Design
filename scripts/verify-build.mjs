// production build verification and deployment checks
import { Buffer } from "node:buffer";
import { readFile, access } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import assert from 'node:assert/strict';
import { parseJobsHash } from '../src/js/core/HashRouter.js';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const pages = ['index.html', 'jobs.html', 'job-details.html', 'apply.html'];
const origin = 'https://example.invalid';
const prefix = '/Web-Technologies-and-Web-Design/';
const documents = new Map();

for (const page of pages) {
    documents.set(page, await readFile(resolve(dist, page), 'utf8'));
}

// Check URLs as if the files were deployed below the GitHub Pages repository path.
for (const [page, html] of documents) {
    for (const match of html.matchAll(/\b(href|src|srcset|action)\s*=\s*["']([^"']+)["']/gi)) {
        const [, attribute, value] = match;
        const references = attribute.toLowerCase() === 'srcset'
            ? value.split(',').map((entry) => entry.trim().split(/\s+/)[0])
            : [value];
        for (const reference of references) {
            const url = new URL(reference, `${origin}${prefix}${page}`);
            if (url.origin !== origin) continue;
            assert(url.pathname.startsWith(prefix), `${page}: URL leaves deployment root: ${reference}`);
            const name = decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html';
            const file = resolve(dist, name);
            const local = relative(dist, file);
            assert(!local.startsWith('..') && !isAbsolute(local), `${page}: unsafe path: ${reference}`);
            await access(file);
            if (url.hash && documents.has(name)) {
                if (name === 'jobs.html' && url.hash.startsWith('#/')) {
                    assert.notEqual(
                        parseJobsHash(url.hash).name,
                        'not-found',
                        `${page}: unknown hash route ${reference}`
                    );
                } else {
                    const id = decodeURIComponent(url.hash.slice(1));
                    const ids = [...documents.get(name).matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]);
                    assert(ids.includes(id), `${page}: missing target ${reference}`);
                }
            }
        }
    }
    assert(/<link\b[^>]*href=["'][^"']*assets\/styles\/main\.css["']/i.test(html), `${page}: missing main.css link`);
    assert(/<source\b[^>]*type=["']image\/webp["'][^>]*srcset=/i.test(html), `${page}: missing responsive WebP source`);
}

const css = await readFile(resolve(dist, 'assets/styles/main.css'), 'utf8');
const sourceCss = await readFile(resolve(root, 'public/assets/styles/main.css'), 'utf8');
assert.equal(css, sourceCss, 'Published CSS differs from freshly compiled CSS');
for (const width of [360, 768, 1280]) {
    assert(new RegExp(`min-width:\\s*${width}px`).test(css), `Missing breakpoint ${width}px`);
}
for (const count of [4, 8, 12]) {
    assert(new RegExp(`repeat\\(\\s*${count}\\s*,`).test(css), `Missing ${count}-column grid`);
}
for (const name of ['appear', 'fade', 'slide']) {
    assert(new RegExp(`@keyframes\\s+${name}\\b`).test(css), `Missing keyframes ${name}`);
    assert([...documents.values()].some((html) => html.includes(`u-animate-${name}`)), `Unused animation ${name}`);
}
assert(/@media\s*print\b/.test(css), 'Missing print styles');
assert(/prefers-reduced-motion/.test(css), 'Missing reduced-motion support');
assert(/\.u-visually-hidden\b/.test(css), 'Missing visibility utility');
assert(/\.u-mt-2\b/.test(css), 'Missing spacing utility');
// Step 9: verify the Lab 4 controls are included in the compiled CSS.
const requiredSelectors = [
    '.job-card__like',
    '.like-status',
    '.api-status',
    '.api-retry',
    '.pagination__button',
    '.application-form__error',
    '.jobs-route-detail'
];

for (const selector of requiredSelectors) {
    assert(css.includes(selector), `Missing interactive stylesheet rule: ${selector}`);
}

for (const state of ['data-state', 'aria-invalid', 'aria-pressed', 'focus-visible']) {
    assert(css.includes(state), `Missing accessible control styling: ${state}`);
}

for (const [page, expected] of [
    ['index.html', ['featured-job-list', 'featured-like-status']],
    ['jobs.html', ['jobs-pagination', 'jobs-route-detail', 'jobs-like-status']],
    ['job-details.html', ['details-status', 'detail-apply']],
    ['apply.html', ['application-form', 'application-submit', 'application-success']]
]) {
    const html = documents.get(page);

    for (const id of expected) {
        assert(html.includes(`id="${id}"`), `${page}: missing Lab 4 control #${id}`);
    }
}

console.log(`Verified ${pages.length} pages, local asset URLs, navigation anchors, CSS and required responsive features (${Buffer.byteLength(css)} bytes).`);
