// Optimistic updates for the demonstration vacancy like counter.
// The backend stores a shared "liked" flag, not a per-user reaction.
export class OptimisticLikes
{
    constructor(service, {
        onChange = () => {},
        onSuccess = () => {},
        onError = () => {},
        onSettled = () => {}
    } = {})
    {
        if (!service || typeof service.update !== 'function')
        {
            throw new TypeError('OptimisticLikes requires an ItemService with update().');
        }

        for (const callback of [onChange, onSuccess, onError, onSettled])
        {
            if (typeof callback !== 'function')
            {
                throw new TypeError('Like callbacks must be functions.');
            }
        }

        this.service = service;
        this.onChange = onChange;
        this.onSuccess = onSuccess;
        this.onError = onError;
        this.onSettled = onSettled;
        this.pending = new Set();
    }

    async toggle(job)
    {
        const id = Number(job?.id);

        if (!Number.isSafeInteger(id) || id < 1)
        {
            throw new RangeError('A like requires a positive job ID.');
        }

        if (this.pending.has(id))
        {
            return false;
        }

        const previousLikes = Number(job.likes);

        if (!Number.isSafeInteger(previousLikes) || previousLikes < 0
            || typeof job.liked !== 'boolean')
        {
            throw new TypeError('A job must have a valid likes counter and liked flag.');
        }

        const previousLiked = job.liked;
        const nextLiked = !previousLiked;
        const nextLikes = Math.max(0, previousLikes + (nextLiked ? 1 : -1));

        this.pending.add(id);
        job.likes = nextLikes;
        job.liked = nextLiked;
        job.likePending = true;
        this.onChange(job);

        let successful = false;

        try
        {
            const saved = await this.service.update(id, {
                likes: nextLikes,
                liked: nextLiked
            });

            // An invalid API response must not be represented as a saved reaction.
            if (!saved || Number(saved.id) !== id
                || saved.likes !== nextLikes || saved.liked !== nextLiked)
            {
                throw new Error('Invalid response to the like update.');
            }

            successful = true;
            this.onSuccess(job);
        }
        catch (error)
        {
            job.likes = previousLikes;
            job.liked = previousLiked;
            this.onError(job, error);
        }
        finally
        {
            job.likePending = false;
            this.pending.delete(id);
            this.onChange(job);
            this.onSettled(job);
        }

        return successful;
    }
}
