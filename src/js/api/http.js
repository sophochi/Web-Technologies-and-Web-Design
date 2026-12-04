import axios from 'axios';
import { getStaticDemoResponse } from './staticDemo.js';

// In Codespaces, Vite forwards /api to json-server on port 5174.
// On the published GitHub Pages lab4 path, there is no backend:
// use bundled, read-only demonstration jobs and companies.
const configuredBaseUrl = import.meta.env?.VITE_API_BASE_URL;
const previewBase = import.meta.env?.BASE_URL || '';
const isPublicPreview = Boolean(import.meta.env?.PROD)
    && /\/lab4\/$/.test(previewBase)
    && !configuredBaseUrl?.trim();

async function staticAdapter(config)
{
    // Vite includes this local fixture only in the public preview bundle.
    const { default: database } = await import('./demo-data.json');
    return getStaticDemoResponse(config, database);
}

function showPreviewNotice()
{
    const notice = document.getElementById('public-demo-notice');

    if (notice)
    {
        notice.hidden = false;
    }
}

if (isPublicPreview && typeof document !== 'undefined')
{
    if (document.readyState === 'loading')
    {
        document.addEventListener('DOMContentLoaded', showPreviewNotice, { once: true });
    }
    else
    {
        showPreviewNotice();
    }
}

export const api = axios.create({
    baseURL: configuredBaseUrl?.trim() || '/api/topic9',
    timeout: 10000,
    headers: {
        Accept: 'application/json'
    },
    ...(isPublicPreview ? { adapter: staticAdapter } : {})
});

export default api;
