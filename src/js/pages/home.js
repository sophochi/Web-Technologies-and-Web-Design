import { ItemService } from '../api/ItemService.js';
import { ListView } from '../components/ListView.js';
import { AsyncState } from '../components/AsyncState.js';
import { OptimisticLikes } from '../core/OptimisticLikes.js';

const jobsService = new ItemService('jobs');

async function loadFeaturedJobs()
{
    const container = document.querySelector('#featured-job-list');
    const status = document.querySelector('#featured-status');
    const likeStatus = document.getElementById('featured-like-status');

    if (!container || !status)
    {
        return;
    }

    const retry = document.getElementById('featured-retry');
    const viewState = new AsyncState(status, { region: container, retryButton: retry });

    if (retry)
    {
        retry.addEventListener('click', () => void loadFeaturedJobs());
    }

    const listView = new ListView(container, {
        itemClass: 'featured-jobs__item l-col--card u-animate-slide',
        onLike: job => void likes.toggle(job)
    });

    const likes = new OptimisticLikes(jobsService, {
        onChange: job =>
        {
            listView.updateLike(job);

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
                likeStatus.textContent = 'Could not save the reaction for '
                    + job.title + '. Previous value restored.';
            }
        }
    });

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
