import { ItemService } from '../api/ItemService.js';
import { ListView } from '../components/ListView.js';
import { Paginator } from '../components/Paginator.js';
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
    const status = document.getElementById('jobs-status');
    const title = document.getElementById('results-title');
    const summary = document.getElementById('results-summary');
    const pagination = document.getElementById('jobs-pagination');
    const companySelect = document.getElementById('company');
    const sortSelect = document.getElementById('sort-order');
    const newestToggle = document.getElementById('filter-newest');
    const resetButton = document.getElementById('clear-filters');

    if (!searchForm || !filterForm || !list || !status || !title
        || !summary || !pagination || !companySelect || !sortSelect
        || !newestToggle || !resetButton)
    {
        return;
    }

    const rolesInput = document.getElementById('jobs-role');
    const locationInput = document.getElementById('jobs-location');
    const remoteInput = document.getElementById('filter-remote');
    const juniorInput = document.getElementById('filter-junior');
    const categoryInputs = [...filterForm.querySelectorAll('[data-category]')];
    const view = new ListView(list);

    let state = readJobsQuery(window.location.search);
    let jobs = [];
    let loaded = false;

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

        status.hidden = current.total !== 0;
        status.textContent = current.total === 0
            ? 'No vacancies match these filters. Try a broader search.'
            : '';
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

    syncControls();
    status.hidden = false;
    status.textContent = 'Loading available jobs…';
    summary.textContent = '';
    resetButton.disabled = true;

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
        status.hidden = false;
        status.textContent = 'Jobs could not be loaded. Check that json-server is running on port 5174.';
        console.error('JOBLY: failed to load jobs', error);
        return;
    }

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
