function paginationButton(text, page, active, disabled, onChange)
{
    const button = document.createElement('button');
    button.className = 'pagination__button';
    button.type = 'button';
    button.textContent = text;
    button.disabled = disabled;

    if (active)
    {
        button.setAttribute('aria-current', 'page');
    }

    if (!disabled)
    {
        button.addEventListener('click', () => onChange(page));
    }

    return button;
}

export class Paginator
{
    constructor(container, onPageChange, { visiblePages = 5 } = {})
    {
        if (!container || typeof container.replaceChildren !== 'function')
        {
            throw new TypeError('Paginator requires a DOM container.');
        }

        if (typeof onPageChange !== 'function')
        {
            throw new TypeError('Paginator requires an onPageChange callback.');
        }

        if (!Number.isSafeInteger(visiblePages) || visiblePages < 1)
        {
            throw new RangeError('visiblePages must be a positive integer.');
        }

        this.container = container;
        this.onPageChange = onPageChange;
        this.visiblePages = visiblePages;
    }

    render({ page = 1, totalPages = 1 } = {})
    {
        if (!Number.isSafeInteger(page) || page < 1)
        {
            throw new RangeError('page must be a positive integer.');
        }

        if (!Number.isSafeInteger(totalPages) || totalPages < 0)
        {
            throw new RangeError('totalPages must be a non-negative integer.');
        }

        if (totalPages <= 1)
        {
            this.container.replaceChildren();
            return;
        }

        const current = Math.min(page, totalPages);
        const navigation = document.createElement('nav');
        navigation.className = 'pagination';
        navigation.setAttribute('aria-label', 'Job results pages');

        navigation.append(
            paginationButton('Previous', current - 1, false, current === 1, this.onPageChange)
        );

        const count = Math.min(totalPages, this.visiblePages);
        const first = Math.max(
            1,
            Math.min(current - Math.floor(count / 2), totalPages - count + 1)
        );

        for (let number = first; number < first + count; number += 1)
        {
            const isCurrent = number === current;

            navigation.append(
                paginationButton(String(number), number, isCurrent, isCurrent, this.onPageChange)
            );
        }

        navigation.append(
            paginationButton('Next', current + 1, false, current === totalPages, this.onPageChange)
        );

        this.container.replaceChildren(navigation);
    }
}

export default Paginator;
