import { ItemService } from '../api/ItemService.js';
import { AsyncState } from '../components/AsyncState.js';

const jobsService = new ItemService('jobs');

function setText(id, value)
{
    const element = document.getElementById(id);

    if (element)
    {
        element.textContent = value ?? '';
    }
}

function setMetaContent(id, value)
{
    const element = document.getElementById(id);

    if (element)
    {
        element.setAttribute('content', String(value ?? ''));
    }
}

function renderItems(id, items, { microdata = false } = {})
{
    const container = document.getElementById(id);

    if (!container)
    {
        return;
    }

    const fragment = document.createDocumentFragment();

    for (const text of Array.isArray(items) ? items : [])
    {
        const item = document.createElement('li');
        item.textContent = String(text);

        if (microdata)
        {
            item.setAttribute('itemprop', 'skills');
        }

        fragment.append(item);
    }

    container.replaceChildren(fragment);
}

export function renderJobDetails(job)
{
    setText('detail-company-name', job.company);
    setText('detail-title', job.title);
    setText('detail-description', job.description);
    setText('detail-salary', job.salaryLabel);
    setText('detail-work-mode', job.workMode);
    setText('detail-location', job.location);

    renderItems('detail-tags', [
        job.workMode,
        job.employmentType,
        job.level
    ].filter(Boolean));

    renderItems('detail-responsibilities', job.responsibilities);
    renderItems('detail-skills', job.tags, { microdata: true });
    renderItems('detail-highlights', job.tags);

    const badge = document.getElementById('detail-featured');

    if (badge)
    {
        badge.hidden = !job.featured;
    }

    setMetaContent('detail-date-posted', job.posted || job.date);
    setMetaContent('detail-employment-type', String(job.employmentType || '').toUpperCase().replace(/[^A-Z]+/g, '_'));
    setMetaContent('detail-currency', job.currency || 'USD');
    setMetaContent('detail-salary-min', job.salaryMin);
    setMetaContent('detail-salary-max', job.salaryMax);

    const remoteMeta = document.getElementById('detail-remote-meta');

    if (remoteMeta)
    {
        if (job.workMode === 'Remote')
        {
            remoteMeta.setAttribute('itemprop', 'jobLocationType');
            remoteMeta.setAttribute('content', 'TELECOMMUTE');
        }
        else
        {
            remoteMeta.remove();
        }
    }

    const applyLink = document.getElementById('detail-apply');

    if (applyLink)
    {
        applyLink.href = './apply.html?jobId=' + encodeURIComponent(job.id);
    }

    document.title = (job.title || 'Startup job') + ' — JOBLY';

    const descriptionMeta = document.querySelector('meta[name="description"]');

    if (descriptionMeta)
    {
        descriptionMeta.setAttribute('content', job.description || '');
    }
}

async function loadJobDetails()
{
    const status = document.getElementById('details-status');
    const article = document.getElementById('details-article');

    if (!status || !article)
    {
        return;
    }

    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get('id') ?? '1';
    const id = Number(requestedId);

    const retry = document.getElementById('details-retry');
    const viewState = new AsyncState(status, { region: article, retryButton: retry });

    if (retry)
    {
        retry.addEventListener('click', () => void loadJobDetails());
    }

    article.hidden = true;

    if (!Number.isSafeInteger(id) || id < 1)
    {
        viewState.error('Invalid job ID.');
        if (retry) retry.hidden = true;
        return;
    }

    viewState.loading('Loading role details…');

    try
    {
        const job = await jobsService.getById(id);

        if (!job || !job.id)
        {
            throw new Error('Job is missing from the API response.');
        }

        renderJobDetails(job);
        article.hidden = false;
        viewState.ready();
    }
    catch (error)
    {
        article.hidden = true;
        viewState.error(error.response?.status === 404
            ? 'This job was not found.'
            : 'Role details could not be loaded. Check the API connection.');
        if (retry && error.response?.status === 404) retry.hidden = true;
        console.error('JOBLY: failed to load job details', error);
    }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined')
{
    void loadJobDetails();
}
