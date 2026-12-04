// Reusable accessible loading, ready, empty and error states.
export class AsyncState
{
    constructor(status, { region = null, retryButton = null } = {})
    {
        if (!status)
        {
            throw new TypeError('AsyncState requires a status element.');
        }

        this.status = status;
        this.region = region;
        this.retryButton = retryButton;

        if (this.retryButton)
        {
            this.retryButton.hidden = true;
        }
    }

    setState(kind, message = '')
    {
        this.status.textContent = message;
        this.status.hidden = kind === 'ready';
        this.status.setAttribute('data-state', kind);

        if (this.region)
        {
            this.region.setAttribute('aria-busy', String(kind === 'loading'));
        }

        if (this.retryButton)
        {
            this.retryButton.hidden = kind !== 'error';
        }
    }

    loading(message = 'Loading…')
    {
        this.setState('loading', message);
    }

    ready()
    {
        this.setState('ready');
    }

    empty(message = 'No results found.')
    {
        this.setState('empty', message);
    }

    error(message = 'Unable to load data.')
    {
        this.setState('error', message);
    }
}
