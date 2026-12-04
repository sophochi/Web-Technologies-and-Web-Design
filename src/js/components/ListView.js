// DOM rendering uses vanilla JavaScript, without HTML string interpolation.
function node(tagName, className = '', text)
{
    const element = document.createElement(tagName);

    if (className)
    {
        element.className = className;
    }

    if (text !== undefined && text !== null)
    {
        element.textContent = String(text);
    }

    return element;
}

function salaryElement(job)
{
    const salary = node('p', 'job-card__salary');
    salary.setAttribute('itemprop', 'baseSalary');
    salary.setAttribute('itemscope', '');
    salary.setAttribute('itemtype', 'https://schema.org/MonetaryAmount');

    const currency = node('meta');
    currency.setAttribute('itemprop', 'currency');
    currency.setAttribute('content', job.currency || 'USD');
    salary.append(currency);

    const value = node('span', '', job.salaryLabel || '');
    value.setAttribute('itemprop', 'value');
    value.setAttribute('itemscope', '');
    value.setAttribute('itemtype', 'https://schema.org/QuantitativeValue');

    for (const [name, amount] of [
        ['minValue', job.salaryMin],
        ['maxValue', job.salaryMax],
        ['unitText', 'YEAR']
    ])
    {
        if (amount !== undefined)
        {
            const meta = node('meta');
            meta.setAttribute('itemprop', name);
            meta.setAttribute('content', String(amount));
            value.append(meta);
        }
    }

    salary.append(value);
    return salary;
}

export class ListView
{
    constructor(container, {
        detailHref = './job-details.html',
        detailUrl = null,
        itemClass = 'jobs-results__item',
        onLike = null
    } = {})
    {
        if (!container || typeof container.replaceChildren !== 'function')
        {
            throw new TypeError('ListView requires a DOM container.');
        }

        if (onLike !== null && typeof onLike !== 'function')
        {
            throw new TypeError('onLike must be a function or null.');
        }

        this.container = container;
        if (detailUrl !== null && typeof detailUrl !== 'function')
        {
            throw new TypeError('detailUrl must be a function or null.');
        }

        this.detailHref = detailHref;
        this.detailUrl = detailUrl;
        this.itemClass = itemClass;
        this.onLike = onLike;
        this.likeButtons = new Map();
    }

    updateLikeButton(button, job)
    {
        const pressed = Boolean(job.liked);
        const count = Number(job.likes) || 0;
        button.textContent = (pressed ? 'Unlike' : 'Like') + ' (' + count + ')';
        button.setAttribute('aria-label',
            (pressed ? 'Unlike ' : 'Like ') + (job.title || 'this role')
            + ', ' + count + ' likes');
        button.setAttribute('aria-pressed', String(pressed));
        button.setAttribute('aria-busy', String(Boolean(job.likePending)));
        button.disabled = Boolean(job.likePending);
    }

    updateLike(job)
    {
        const button = this.likeButtons.get(Number(job?.id));

        if (button)
        {
            this.updateLikeButton(button, job);
        }
    }

    createCard(job)
    {
        const id = Number(job?.id);

        if (!Number.isSafeInteger(id) || id < 1)
        {
            throw new TypeError('A job must have a positive numeric id.');
        }

        const item = node('li', this.itemClass);
        const article = node(
            'article',
            'job-card job-card--' + (job.featured ? 'featured' : 'default')
        );
        article.setAttribute('itemscope', '');
        article.setAttribute('itemtype', 'https://schema.org/JobPosting');

        const posted = node('meta');
        posted.setAttribute('itemprop', 'datePosted');
        posted.setAttribute('content', job.posted || job.date || '');
        article.append(posted);

        const header = node('header', 'job-card__header');
        const company = node('p', 'job-card__company');
        company.setAttribute('itemprop', 'hiringOrganization');
        company.setAttribute('itemscope', '');
        company.setAttribute('itemtype', 'https://schema.org/Organization');

        const companyName = node('span', '', job.company || '');
        companyName.setAttribute('itemprop', 'name');
        company.append(companyName);
        header.append(company);

        if (job.featured)
        {
            header.append(node('span', 'job-card__badge', 'Featured'));
        }

        const title = node('h3', 'job-card__title', job.title || '');
        title.setAttribute('itemprop', 'title');
        header.append(title);
        article.append(header);

        const meta = node(
            'p',
            'job-card__meta',
            (job.workMode || '') + ' · ' + (job.employmentType || '')
        );
        article.append(meta);
        article.append(node('p', 'job-card__location', job.location || ''));
        article.append(salaryElement(job));

        const tags = node('ul', 'job-card__tags');

        for (const tag of Array.isArray(job.tags) ? job.tags : [])
        {
            tags.append(node('li', 'job-card__tag', tag));
        }

        article.append(tags);

        const link = node('a', 'job-card__link', 'View role');
        link.setAttribute('href', this.detailUrl ? this.detailUrl(job) : this.detailHref + '?id=' + id);
        article.append(link);

        if (this.onLike)
        {
            const like = node('button', 'job-card__like');
            like.setAttribute('type', 'button');
            like.setAttribute('data-like-job-id', String(id));
            this.updateLikeButton(like, job);
            like.addEventListener('click', () => this.onLike(job, like));
            this.likeButtons.set(id, like);
            article.append(like);
        }

        item.append(article);
        return item;
    }

    render(jobs)
    {
        if (!Array.isArray(jobs))
        {
            throw new TypeError('ListView.render expects an array.');
        }

        const fragment = document.createDocumentFragment();
        this.likeButtons.clear();

        if (jobs.length === 0)
        {
            fragment.append(
                node('li', this.itemClass + ' ' + this.itemClass + '--empty', 'No jobs found.')
            );
        }
        else
        {
            for (const job of jobs)
            {
                fragment.append(this.createCard(job));
            }
        }

        this.container.replaceChildren(fragment);
    }

    clear()
    {
        this.container.replaceChildren();
    }
}

export default ListView;
