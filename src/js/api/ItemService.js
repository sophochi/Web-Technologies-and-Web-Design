import { api } from './http.js';
import { sharedRequestCache } from '../core/RequestCache.js';

const SORT_FIELDS = new Set([
    'date', 'posted', 'title', 'name', 'salaryMin', 'salaryMax', 'likes'
]);

const FILTER_FIELDS = new Set([
    'companyId', 'category', 'workMode', 'juniorFriendly',
    'featured', 'location_like', 'tags_like'
]);

function positiveInteger(value, name)
{
    const number = Number(value);

    if (!Number.isSafeInteger(number) || number < 1)
    {
        throw new RangeError(name + ' must be a positive integer.');
    }

    return number;
}

function objectPayload(value)
{
    if (value === null || typeof value !== 'object' || Array.isArray(value))
    {
        throw new TypeError('Payload must be an object.');
    }

    return value;
}

export class ItemService
{
    constructor(resource = 'jobs', client = api, {
        cache = client === api ? sharedRequestCache : null
    } = {})
    {
        if (typeof resource !== 'string' || !/^[a-z][a-z-]*$/.test(resource))
        {
            throw new TypeError('Invalid API resource name.');
        }

        if (!client || typeof client.get !== 'function')
        {
            throw new TypeError('An HTTP client with a get method is required.');
        }

        this.resource = resource;
        this.client = client;
        // Cache public vacancy/company GET requests only; never cache applications.
        this.cache = resource === 'jobs' || resource === 'companies' ? cache : null;
    }

    async list({
        page = 1,
        limit = 6,
        query = '',
        filters = {},
        sortBy = 'date',
        order = 'desc',
        signal
    } = {})
    {
        const currentPage = positiveInteger(page, 'page');
        const pageSize = positiveInteger(limit, 'limit');
        const params = {
            _page: currentPage,
            _limit: pageSize
        };

        if (query !== '')
        {
            if (typeof query !== 'string')
            {
                throw new TypeError('Search query must be a string.');
            }

            const search = query.trim();

            if (search)
            {
                params.q = search;
            }
        }

        if (sortBy)
        {
            if (!SORT_FIELDS.has(sortBy))
            {
                throw new RangeError('Unsupported sort field: ' + sortBy);
            }

            if (order !== 'asc' && order !== 'desc')
            {
                throw new RangeError('Sort order must be asc or desc.');
            }

            params._sort = sortBy;
            params._order = order;
        }

        if (filters === null || typeof filters !== 'object' || Array.isArray(filters))
        {
            throw new TypeError('Filters must be an object.');
        }

        for (const [key, value] of Object.entries(filters))
        {
            if (!FILTER_FIELDS.has(key))
            {
                throw new RangeError('Unsupported filter: ' + key);
            }

            if (value !== '' && value !== null && value !== undefined)
            {
                params[key] = value;
            }
        }

        const fetchList = async () =>
        {
            const response = await this.client.get('/' + this.resource, {
                params,
                signal
            });

            if (!Array.isArray(response.data))
            {
                throw new TypeError('Expected an array from the list endpoint.');
            }

            const headerTotal = response.headers?.get?.('x-total-count')
                ?? response.headers?.['x-total-count'];

            const total = headerTotal === undefined || headerTotal === null
                ? response.data.length
                : Number(headerTotal);

            if (!Number.isSafeInteger(total) || total < 0)
            {
                throw new TypeError('Invalid X-Total-Count response header.');
            }

            return {
                items: response.data,
                page: currentPage,
                limit: pageSize,
                total,
                totalPages: Math.ceil(total / pageSize)
            };
        };

        if (this.cache && !signal)
        {
            const key = this.resource + ':list:' + JSON.stringify(params);
            return this.cache.getOrLoad(key, fetchList);
        }

        return fetchList();
    }

    async getById(id, { signal } = {})
    {
        const itemId = positiveInteger(id, 'id');
        const fetchItem = async () =>
        {
            const response = await this.client.get('/' + this.resource + '/' + itemId, {
                signal
            });

            return response.data;
        };

        if (this.cache && !signal)
        {
            return this.cache.getOrLoad(
                this.resource + ':item:' + itemId,
                fetchItem
            );
        }

        return fetchItem();
    }

    async create(payload, { signal } = {})
    {
        const response = await this.client.post(
            '/' + this.resource,
            objectPayload(payload),
            { signal }
        );

        this.cache?.invalidatePrefix(this.resource + ':');
        return response.data;
    }

    async update(id, changes, { signal } = {})
    {
        const itemId = positiveInteger(id, 'id');
        const response = await this.client.patch(
            '/' + this.resource + '/' + itemId,
            objectPayload(changes),
            { signal }
        );

        this.cache?.invalidatePrefix(this.resource + ':');
        return response.data;
    }
}

export default ItemService;
