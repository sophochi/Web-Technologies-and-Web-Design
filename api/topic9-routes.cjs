// Exact JOBLY routes. Keep the topic9 API stable across json-server versions.
// This middleware runs before the generic router and preserves query parameters.
function topic9Routes(req, _res, next)
{
    const path = req.url.split('?')[0];
    const query = req.url.slice(path.length);

    // Example: /topic9/jobs/2/applications -> /t9_applications?jobId=2
    const nested = /^\/topic9\/jobs\/([1-9]\d*)\/applications\/?$/.exec(path);

    if (nested)
    {
        req.url = '/t9_applications?jobId=' + nested[1]
            + (query ? '&' + query.slice(1) : '');
        next();
        return;
    }

    const direct = /^\/topic9\/(jobs|companies|applications)(?:\/([1-9]\d*))?\/?$/.exec(path);

    if (direct)
    {
        req.url = '/t9_' + direct[1] + (direct[2] ? '/' + direct[2] : '') + query;
    }

    next();
}

module.exports = topic9Routes;
