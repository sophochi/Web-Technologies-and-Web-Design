import { ItemService } from '../api/ItemService.js';
import { ListView } from '../components/ListView.js';

const jobsService = new ItemService('jobs');

async function loadJobs()
{
    const container = document.querySelector('#job-list');
    const status = document.querySelector('#jobs-status');
    const title = document.querySelector('#results-title');

    if (!container || !status || !title)
    {
        return;
    }

    status.hidden = false;
    status.textContent = 'Loading available jobs…';

    try
    {
        // Show all seeded vacancies. Search, filtering and pagination are
        // handled by the next laboratory step.
        const result = await jobsService.list({
            page: 1,
            limit: 100,
            sortBy: 'date',
            order: 'desc'
        });

        new ListView(container).render(result.items);
        title.textContent = result.total + (result.total === 1 ? ' startup role' : ' startup roles');
        status.textContent = '';
        status.hidden = true;
    }
    catch (error)
    {
        container.replaceChildren();
        title.textContent = 'Startup roles';
        status.textContent = 'Jobs could not be loaded. Check that json-server is running on port 5174.';
        console.error('JOBLY: failed to load jobs', error);
    }
}

void loadJobs();
