import { ItemService } from '../api/ItemService.js';
import { ListView } from '../components/ListView.js';
import { Paginator } from '../components/Paginator.js';
import { AsyncState } from '../components/AsyncState.js';
import { HashRouter } from '../core/HashRouter.js';
import { OptimisticLikes } from '../core/OptimisticLikes.js';
import {
    JOBS_PER_PAGE,
    readJobsQuery,
    writeJobsQuery,
    filterAndSortJobs,
    paginateJobs
} from '../core/jobFilters.js';

const jobsService = new ItemService('jobs');
const companiesService = new ItemService('companies');

// Fetch all API pages for the small demo dataset so multiple category
// selections can be combined with OR without relying on json-server regexes.
async function getCatalogue()
{
    const first = await jobsService.list({ page: 1, limit: 100, sortBy: 'date' });
    const catalogue = [...first.items];

    for (let page = 2; page <= first.totalPages; page += 1)
    {
        const result = await jobsService.list({ page, limit: 100, sortBy: 'date' });
        catalogue.push(...result.items);
    }

    return catalogue;
}

function createCompanyOption(company)
{
    const option = document.createElement('option');
    option.value = String(company.id);
    option.textContent = company.name;
    return option;
}

export async function initializeJobsPage()
{
    const searchForm = document.getElementById('jobs-search-form');
    const filterForm = document.getElementById('jobs-filter-form');
    const list = document.getElementById('job-list');
    const likeStatus = document.getElementById('jobs-like-status');
    const status = document.getElementById('jobs-status');
    const title = document.getElementById('results-title');
    const summary = document.getElementById('results-summary');
    const pagination = document.getElementById('jobs-pagination');
    const companySelect = document.getElementById('company');
    const sortSelect = document.getElementById('sort-order');
    const newestToggle = document.getElementById('filter-newest');
    const resetButton = document.getElementById('clear-filters');
    const retryButton = document.getElementById('jobs-retry');
    const resultsSection = document.getElementById('jobs-results-section');
    const detailSection = document.getElementById('jobs-route-detail');
    const detailContent = document.getElementById('route-detail-content');
    const detailStatus = document.getElementById('route-detail-status');
    const detailRetry = document.getElementById('route-detail-retry');

    if (!searchForm || !filterForm || !list || !status || !title
        || !summary || !pagination || !companySelect || !sortSelect
        || !newestToggle || !resetButton || !resultsSection
        || !detailSection || !detailContent || !detailStatus)
    {
        return;
    }

    const rolesInput = document.getElementById('jobs-role');
    const locationInput = document.getElementById('jobs-location');
    const remoteInput = document.getElementById('filter-remote');
    const juniorInput = document.getElementById('filter-junior');
    const categoryInputs = [...filterForm.querySelectorAll('[data-category]')];
    const view = new ListView(list, {
        detailUrl: job => '#/jobs/' + job.id,
        onLike: job => void likes.toggle(job)
    });

    const likes = new OptimisticLikes(jobsService, {
        onChange: job =>
        {
            view.updateLike(job);

            if (job.likePending && likeStatus)
            {
                likeStatus.hidden = false;
                likeStatus.textContent = 'Saving reaction for ' + job.title + '…';
            }
        },
        onSuccess: job =>
        {
            if (likeStatus)
            {
                likeStatus.hidden = false;
                likeStatus.textContent = job.liked
                    ? 'Liked ' + job.title + '.'
                    : 'Removed like from ' + job.title + '.';
            }
        },
        onError: job =>
        {
            if (likeStatus)
            {
                likeStatus.hidden = false;
                likeStatus.textContent =
                    'Could not save the reaction for ' + job.title
                    + '. Previous value restored.';
            }
        },
        onSettled: () =>
        {
            // Resort only after the request settles, preserving the like button
            // during optimistic updates and preventing stale page ordering.
            if (loaded && state.sort === 'most-liked')
            {
                render();
            }
        }
    });
    const listState = new AsyncState(status, {
        region: list,
        retryButton
    });
    const routeState = new AsyncState(detailStatus, {
        region: detailContent,
        retryButton: detailRetry
    });

    let state = readJobsQuery(window.location.search);
    let jobs = [];
    let loaded = false;
    let activeRouteVersion = 0;

    const paginator = new Paginator(pagination, page =>
    {
        state.page = page;
        updateHistory();
        render();
        title.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    function syncControls()
    {
        rolesInput.value = state.query;
        locationInput.value = state.location;
        remoteInput.checked = state.remote;
        juniorInput.checked = state.juniorFriendly;
        companySelect.value = state.companyId;
        sortSelect.value = state.sort;
        newestToggle.checked = state.sort === 'newest';

        for (const input of categoryInputs)
        {
            input.checked = state.categories.includes(input.value);
        }
    }

    function readControls()
    {
        return {
            query: rolesInput.value.trim(),
            location: locationInput.value.trim(),
            remote: remoteInput.checked,
            juniorFriendly: juniorInput.checked,
            categories: categoryInputs.filter(input => input.checked).map(input => input.value),
            companyId: companySelect.value,
            sort: sortSelect.value,
            page: 1
        };
    }

    function updateHistory(replace = false)
    {
        const query = writeJobsQuery(state);
        const next = window.location.pathname
            + (query ? '?' + query : '')
            + window.location.hash;

        const current = window.location.pathname + window.location.search + window.location.hash;

        if (next !== current)
        {
            window.history[replace ? 'replaceState' : 'pushState'](null, '', next);
        }
    }

    function render()
    {
        if (!loaded)
        {
            return;
        }

        const results = filterAndSortJobs(jobs, state);
        const current = paginateJobs(results, state.page, JOBS_PER_PAGE);

        if (state.page !== current.page)
        {
            state.page = current.page;
            updateHistory(true);
        }

        view.render(current.items);
        paginator.render(current);

        title.textContent = current.total === 1
            ? '1 startup role'
            : current.total + ' startup roles';

        summary.textContent = current.total === 0
            ? 'No matching roles'
            : 'Showing ' + current.first + '–' + current.last + ' of ' + current.total;

        if (current.total === 0)
        {
            listState.empty('No vacancies match these filters. Try a broader search.');
        }
        else
        {
            listState.ready();
        }
    }

    function applyControls()
    {
        state = readControls();
        updateHistory();
        render();
    }

    searchForm.addEventListener('submit', event =>
    {
        event.preventDefault();
        applyControls();
    });

    filterForm.addEventListener('submit', event =>
    {
        event.preventDefault();
        applyControls();
    });

    for (const input of [...categoryInputs, remoteInput, juniorInput, companySelect])
    {
        input.addEventListener('change', applyControls);
    }

    sortSelect.addEventListener('change', () =>
    {
        newestToggle.checked = sortSelect.value === 'newest';
        applyControls();
    });

    newestToggle.addEventListener('change', () =>
    {
        sortSelect.value = newestToggle.checked ? 'newest' : 'recommended';
        applyControls();
    });

    resetButton.addEventListener('click', () =>
    {
        state = readJobsQuery('');
        syncControls();
        updateHistory();
        render();
    });

    window.addEventListener('popstate', () =>
    {
        state = readJobsQuery(window.location.search);
        syncControls();
        render();
    });

    function setRouteText(id, value)
    {
        const element = document.getElementById(id);

        if (element)
        {
            element.textContent = String(value ?? '');
        }
    }

    function renderRouteJob(job)
    {
        setRouteText('route-detail-company', job.company);
        setRouteText('route-detail-title', job.title);
        setRouteText(
            'route-detail-work',
            [job.level, job.workMode, job.employmentType].filter(Boolean).join(' · ')
        );
        setRouteText('route-detail-location', job.location);
        setRouteText('route-detail-salary', job.salaryLabel);
        setRouteText('route-detail-description', job.description);

        const requirements = document.getElementById('route-detail-requirements');
        const fragment = document.createDocumentFragment();

        for (const requirement of Array.isArray(job.requirements) ? job.requirements : [])
        {
            const item = document.createElement('li');
            item.textContent = String(requirement);
            fragment.append(item);
        }

        requirements.replaceChildren(fragment);
        document.getElementById('route-detail-apply').href = './apply.html?jobId=' + job.id;
        document.getElementById('route-detail-full').href = './job-details.html?id=' + job.id;
    }

    async function showRoute(route)
    {
        const requestVersion = ++activeRouteVersion;

        if (route.name === 'list')
        {
            resultsSection.hidden = false;
            detailSection.hidden = true;
            document.title = 'Startup jobs — JOBLY';
            return;
        }

        resultsSection.hidden = true;
        detailSection.hidden = false;
        detailContent.hidden = true;

        if (route.name === 'not-found')
        {
            setRouteText('route-detail-title', 'Unknown route');
            routeState.empty('Unknown route. Return to the vacancies list.');
            return;
        }

        routeState.loading('Loading role preview…');

        try
        {
            const job = await jobsService.getById(route.id);

            // An older request must never replace a newer hash route.
            if (requestVersion !== activeRouteVersion)
            {
                return;
            }

            if (!job || Number(job.id) !== route.id)
            {
                throw new Error('Unexpected vacancy returned by the API.');
            }

            renderRouteJob(job);
            detailContent.hidden = false;
            document.title = job.title + ' — JOBLY';
            routeState.ready();
        }
        catch (error)
        {
            if (requestVersion !== activeRouteVersion)
            {
                return;
            }

            routeState.error(error.response?.status === 404
                ? 'This vacancy was not found.'
                : 'Role preview could not be loaded. Check the API connection.');
            if (detailRetry && error.response?.status === 404) detailRetry.hidden = true;
            console.error('JOBLY: hash route preview failed', error);
        }
    }

    const router = new HashRouter(route => void showRoute(route), window);

    if (detailRetry)
    {
        detailRetry.addEventListener('click', () => void router.dispatch());
    }

    async function loadCatalogue()
    {
        loaded = false;
        resetButton.disabled = true;
        listState.loading('Loading available jobs…');
        summary.textContent = '';

        try
        {
            jobs = await getCatalogue();
            loaded = true;
            resetButton.disabled = false;
            render();
        }
        catch (error)
        {
            list.replaceChildren();
            pagination.replaceChildren();
            title.textContent = 'Startup roles';
            summary.textContent = '';
            listState.error('Jobs could not be loaded. Check the API connection.');
            console.error('JOBLY: failed to load jobs', error);
        }
    }

    if (retryButton)
    {
        retryButton.addEventListener('click', () => void loadCatalogue());
    }

    syncControls();
    router.start();
    await loadCatalogue();

    try
    {
        const response = await companiesService.list({
            page: 1,
            limit: 100,
            sortBy: 'name',
            order: 'asc'
        });

        for (const company of response.items)
        {
            companySelect.append(createCompanyOption(company));
        }

        // Legacy links could specify the company slug rather than its numeric ID.
        const legacySlug = new URLSearchParams(window.location.search).get('company');

        if (legacySlug && !state.companyId)
        {
            const selected = response.items.find(company => company.slug === legacySlug);

            if (selected)
            {
                state.companyId = String(selected.id);
                updateHistory(true);
                render();
            }
        }

        syncControls();
    }
    catch (error)
    {
        const companyStatus = document.getElementById('company-status');

        if (companyStatus)
        {
            companyStatus.hidden = false;
            companyStatus.textContent = 'Company options are temporarily unavailable.';
        }

        console.error('JOBLY: failed to load companies', error);
    }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined')
{
    void initializeJobsPage();
}
