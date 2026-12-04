// The Jobs page supports hash routes without replacing the four EJS pages.
// #/jobs shows the list; #/jobs/:id displays a dynamic role preview.
export function parseJobsHash(hash = '')
{
    if (!hash || !hash.startsWith('#/'))
    {
        // Standard anchors such as #company-filter must keep working.
        return { name: 'list' };
    }

    const path = hash.slice(1);

    if (path === '/jobs' || path === '/')
    {
        return { name: 'list' };
    }

    const match = /^\/jobs\/([1-9]\d*)$/.exec(path);

    if (match)
    {
        const id = Number(match[1]);

        if (Number.isSafeInteger(id))
        {
            return { name: 'details', id };
        }
    }

    return { name: 'not-found' };
}

export class HashRouter
{
    constructor(onRoute, target)
    {
        if (typeof onRoute !== 'function')
        {
            throw new TypeError('HashRouter requires a route handler.');
        }

        if (!target || typeof target.addEventListener !== 'function')
        {
            throw new TypeError('HashRouter requires a window-like target.');
        }

        this.target = target;
        this.onRoute = onRoute;
        this.boundRoute = () => this.dispatch();
        this.active = false;
    }

    dispatch()
    {
        return this.onRoute(parseJobsHash(this.target.location.hash));
    }

    start()
    {
        if (!this.active)
        {
            this.active = true;
            this.target.addEventListener('hashchange', this.boundRoute);
        }

        return this.dispatch();
    }

    stop()
    {
        if (this.active)
        {
            this.target.removeEventListener('hashchange', this.boundRoute);
            this.active = false;
        }
    }

    navigate(path)
    {
        if (typeof path !== 'string' || !path.startsWith('/'))
        {
            throw new TypeError('Route path must begin with /.');
        }

        this.target.location.hash = '#' + path;
    }
}
