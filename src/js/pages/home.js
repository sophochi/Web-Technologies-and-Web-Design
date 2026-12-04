import { ItemService } from '../api/ItemService.js';
import { ListView } from '../components/ListView.js';
import { AsyncState } from '../components/AsyncState.js';

const jobsService = new ItemService('jobs');

async function loadFeaturedJobs()
{
    const container = document.querySelector('#featured-job-list');
    const status = document.querySelector('#featured-status');

    if (!container || !status)
    {
        return;
    }

    const retry = document.getElementById('featured-retry');
    const viewState = new AsyncState(status, { region: container, retryButton: retry });

    if (retry)
    {
        retry.onclick = () => void loadFeaturedJobs();
    }

    viewState.loading('Loading featured jobs…');

    try
    {
        const result = await jobsService.list({
            page: 1,
            limit: 100,
            sortBy: 'date',
            order: 'desc'
        });

        const featured = result.items
            .filter((job) => job.featured)
            .sort((first, second) => Number(first.id) - Number(second.id))
            .slice(0, 3);

        const listView = new ListView(container, {
            itemClass: 'featured-jobs__item l-col--card u-animate-slide'
        });

        listView.render(featured);

        for (const element of document.querySelectorAll('[data-job-category-count]'))
        {
            const category = element.dataset.jobCategoryCount;
            const count = result.items.filter((job) => job.category === category).length;
            element.textContent = count + (count === 1 ? ' role' : ' roles');
        }

        if (featured.length === 0)
        {
            viewState.empty('No featured vacancies are available.');
        }
        else
        {
            viewState.ready();
        }
    }
    catch (error)
    {
        container.replaceChildren();
        viewState.error('Featured jobs could not be loaded. Check the local API connection.');
        console.error('JOBLY: failed to load featured jobs', error);
    }
}

void loadFeaturedJobs();
