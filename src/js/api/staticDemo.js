// Read-only GitHub Pages fallback for the public Lab 4 preview.
// Codespaces uses the actual json-server API instead.
function notFound(config)
{
    const error = new Error('The requested demo resource does not exist.');
    error.config = config;
    error.response = { status: 404 };
    return error;
}

export function getStaticDemoResponse(config, db)
{
    if (String(config.method || 'get').toLowerCase() !== 'get')
    {
        const error = new Error('The public preview is read-only. Use Codespaces to save changes.');
        error.config = config;
        error.response = { status: 503 };
        throw error;
    }

    const relativePath = String(config.url || '').split('?')[0].replace(/^\/+/, '');
    const match = /^(jobs|companies)(?:\/([1-9]\d*))?$/.exec(relativePath);

    if (!match)
    {
        throw notFound(config);
    }

    const items = db[match[1]];

    if (!Array.isArray(items))
    {
        throw notFound(config);
    }

    if (match[2])
    {
        const job = items.find(item => Number(item.id) === Number(match[2]));

        if (!job)
        {
            throw notFound(config);
        }

        return {
            data: { ...job },
            status: 200,
            statusText: 'OK',
            headers: {},
            config
        };
    }

    const params = config.params || {};
    let filtered = [...items];

    if (params.q)
    {
        const search = String(params.q).toLocaleLowerCase();

        filtered = filtered.filter(item =>
            JSON.stringify(item).toLocaleLowerCase().includes(search)
        );
    }

    for (const [field, value] of Object.entries(params))
    {
        if (field.startsWith('_') || field === 'q' || value == null || value === '')
        {
            continue;
        }

        filtered = filtered.filter(item => String(item[field]) === String(value));
    }

    if (params._sort)
    {
        const key = String(params._sort).split(',')[0];
        const direction = String(params._order || 'asc').toLowerCase() === 'desc' ? -1 : 1;

        filtered.sort((left, right) =>
        {
            const a = left[key];
            const b = right[key];

            if (typeof a === 'number' && typeof b === 'number')
            {
                return (a - b) * direction;
            }

            return String(a ?? '').localeCompare(String(b ?? '')) * direction;
        });
    }

    const total = filtered.length;
    const page = Math.max(1, Number(params._page) || 1);
    const limit = Math.max(1, Number(params._limit) || total || 1);
    const paged = params._page || params._limit
        ? filtered.slice((page - 1) * limit, page * limit)
        : filtered;

    return {
        data: paged,
        status: 200,
        statusText: 'OK',
        headers: { 'x-total-count': String(total) },
        config
    };
}
