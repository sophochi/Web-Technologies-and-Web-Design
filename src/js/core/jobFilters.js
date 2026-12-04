// Search, filters and sorting for the demo JOBLY catalogue.
export const JOBS_PER_PAGE = 6;
export const JOB_SORTS = [
    'recommended',
    'newest',
    'oldest',
    'salary-high',
    'salary-low',
    'title-asc',
    'most-liked'
];

const CATEGORIES = ['Design', 'Engineering', 'Product'];

function validPage(value)
{
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 ? number : 1;
}

function normalized(value)
{
    return String(value ?? '').trim().toLocaleLowerCase('en');
}

export function readJobsQuery(search = '')
{
    const params = new URLSearchParams(search);
    const legacyRole = params.get('role') || '';
    const legacyCategory = CATEGORIES.find(
        category => normalized(category) === normalized(legacyRole)
    );

    const categories = params.getAll('category')
        .map(value => CATEGORIES.find(category => normalized(category) === normalized(value)))
        .filter(Boolean);

    if (legacyCategory && !categories.includes(legacyCategory))
    {
        categories.push(legacyCategory);
    }

    const sort = params.get('sort') || 'recommended';
    const rawCompanyId = params.get('companyId') || '';

    return {
        query: params.get('query') || (legacyCategory ? '' : legacyRole),
        location: params.get('location') || '',
        remote: normalized(params.get('workMode')) === 'remote',
        categories,
        juniorFriendly: params.get('juniorFriendly') === 'true',
        companyId: /^[1-9]\d*$/.test(rawCompanyId) ? rawCompanyId : '',
        sort: JOB_SORTS.includes(sort) ? sort : 'recommended',
        page: validPage(params.get('page') || 1)
    };
}

export function writeJobsQuery(state)
{
    const params = new URLSearchParams();

    if (state.query.trim()) params.set('query', state.query.trim());
    if (state.location.trim()) params.set('location', state.location.trim());
    if (state.remote) params.set('workMode', 'Remote');

    for (const category of CATEGORIES)
    {
        if (state.categories.includes(category))
        {
            params.append('category', category);
        }
    }

    if (state.juniorFriendly) params.set('juniorFriendly', 'true');
    if (state.companyId) params.set('companyId', String(state.companyId));
    if (state.sort !== 'recommended') params.set('sort', state.sort);
    if (state.page > 1) params.set('page', String(state.page));

    return params.toString();
}

export function filterAndSortJobs(items, state)
{
    if (!Array.isArray(items))
    {
        throw new TypeError('Jobs must be an array.');
    }

    const query = normalized(state.query);
    const location = normalized(state.location);
    const selectedCategories = new Set(state.categories);
    const companyId = String(state.companyId || '');

    const matches = items.filter(job =>
    {
        const searchable = [
            job.title, job.company, job.category, job.description,
            ...(Array.isArray(job.tags) ? job.tags : [])
        ].map(normalized).join(' ');

        return (!query || searchable.includes(query))
            && (!location || normalized(job.location).includes(location))
            && (!state.remote || job.workMode === 'Remote')
            && (selectedCategories.size === 0 || selectedCategories.has(job.category))
            && (!state.juniorFriendly || job.juniorFriendly === true)
            && (!companyId || String(job.companyId) === companyId);
    });

    const compareNumber = (a, b, key) => Number(a[key] || 0) - Number(b[key] || 0);
    const compareText = (a, b, key) => String(a[key] || '').localeCompare(String(b[key] || ''), 'en');

    matches.sort((a, b) =>
    {
        let order = 0;

        switch (state.sort)
        {
            case 'newest':
                order = compareText(b, a, 'posted');
                break;
            case 'oldest':
                order = compareText(a, b, 'posted');
                break;
            case 'salary-high':
                order = compareNumber(b, a, 'salaryMin');
                break;
            case 'salary-low':
                order = compareNumber(a, b, 'salaryMin');
                break;
            case 'title-asc':
                order = compareText(a, b, 'title');
                break;
            case 'most-liked':
                order = compareNumber(b, a, 'likes');
                break;
            default:
                order = Number(b.featured) - Number(a.featured);
        }

        return order || Number(a.id) - Number(b.id);
    });

    return matches;
}

export function paginateJobs(items, requestedPage, pageSize = JOBS_PER_PAGE)
{
    if (!Number.isSafeInteger(pageSize) || pageSize < 1)
    {
        throw new RangeError('Page size must be a positive integer.');
    }

    const total = items.length;
    const totalPages = Math.ceil(total / pageSize);
    const page = Math.min(validPage(requestedPage), Math.max(1, totalPages));
    const first = (page - 1) * pageSize;

    return {
        items: items.slice(first, first + pageSize),
        page,
        total,
        totalPages,
        first: total === 0 ? 0 : first + 1,
        last: Math.min(first + pageSize, total)
    };
}
