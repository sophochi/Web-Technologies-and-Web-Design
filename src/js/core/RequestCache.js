// Small, in-memory TTL cache for public demo GET data.
// Pending requests are shared, but rejected requests are never cached.
export class RequestCache
{
    constructor({ ttl = 60000, maxEntries = 100, now = () => Date.now() } = {})
    {
        if (!Number.isFinite(ttl) || ttl < 0)
        {
            throw new RangeError('ttl must be a non-negative number.');
        }

        if (!Number.isSafeInteger(maxEntries) || maxEntries < 1)
        {
            throw new RangeError('maxEntries must be a positive integer.');
        }

        this.ttl = ttl;
        this.maxEntries = maxEntries;
        this.now = now;
        this.values = new Map();
        this.pending = new Map();
        this.versions = new Map();
    }

    async getOrLoad(key, loader)
    {
        const cached = this.values.get(key);

        if (cached && cached.expiresAt > this.now())
        {
            return cached.value;
        }

        this.values.delete(key);

        if (this.pending.has(key))
        {
            return this.pending.get(key);
        }

        const version = this.versions.get(key) || 0;
        const request = Promise.resolve().then(loader);
        this.pending.set(key, request);

        try
        {
            const value = await request;

            if ((this.versions.get(key) || 0) === version && this.ttl > 0)
            {
                if (this.values.size >= this.maxEntries)
                {
                    this.values.delete(this.values.keys().next().value);
                }

                this.values.set(key, {
                    value,
                    expiresAt: this.now() + this.ttl
                });
            }

            return value;
        }
        finally
        {
            if (this.pending.get(key) === request)
            {
                this.pending.delete(key);
            }
        }
    }

    invalidatePrefix(prefix)
    {
        const keys = new Set([
            ...this.values.keys(),
            ...this.pending.keys()
        ]);

        for (const key of keys)
        {
            if (key.startsWith(prefix))
            {
                this.values.delete(key);
                this.pending.delete(key);
                this.versions.set(key, (this.versions.get(key) || 0) + 1);
            }
        }
    }

    clear()
    {
        for (const key of [...this.values.keys(), ...this.pending.keys()])
        {
            this.versions.set(key, (this.versions.get(key) || 0) + 1);
        }

        this.values.clear();
        this.pending.clear();
    }
}

export const sharedRequestCache = new RequestCache();
