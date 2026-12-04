// JOBLY json-server (port 5174) for Codespaces and local development.
const { resolve } = require('node:path');
const jsonServer = require('json-server');
const topic9Routes = require('./topic9-routes.cjs');

const root = resolve(__dirname, '..');
const routes = require('./routes.json');
const app = jsonServer.create();
const port = Number(process.env.PORT || 5174);

app.use(jsonServer.defaults());
app.use(topic9Routes);
app.use(jsonServer.rewriter(routes));
app.use(jsonServer.bodyParser);
app.use(jsonServer.router(resolve(root, 'api/db.json')));

// Bind IPv6 and IPv4 on hosts with dual-stack networking (including Codespaces).
// This also makes ::1 reachable when localhost resolves to IPv6.
const server = app.listen({ port, host: '::', ipv6Only: false }, () =>
{
    console.log('JOBLY JSON API listening on port ' + port);
});

server.on('error', error =>
{
    console.error('JOBLY JSON API failed to start:', error);
    process.exitCode = 1;
});
