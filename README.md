# NestLens — Self-hosted NestJS Devtools Dashboard

A self-hostable, read-only dashboard for exploring NestJS runtime architecture and HTTP API routes.

## Current MVP

- Live overview of modules, providers, controllers, and graph edges
- Module Explorer with direct navigation to focused dependency graphs
- Interactive Dependency Graph (React Flow)
- Provider Explorer
- Routes Explorer powered by a NestJS Swagger / OpenAPI JSON document
- Architecture Audit for circular dependencies, isolated providers, and highly connected modules
- API Health & Performance with request volume, 5xx error rate, throughput, latency percentiles, and per-endpoint performance
- Architecture Impact Analysis for incoming and outgoing graph reachability from a selected node
- Architecture Intelligence overview with a transparent heuristic score and structural hotspots
- Architecture Time Machine with persistent snapshots and structural diffs between captures
- Architecture Report with Markdown and JSON exports of metrics, audit findings, and normalized graph structure
- Search and filter routes by path, method, and tag
- Inspect operation summaries, parameters, auth schemes, request content types, and response descriptions
- Multiple configurable NestJS targets
- Server-side collectors; credentials are never sent to the browser

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

For production, set `DASHBOARD_USERNAME` and `DASHBOARD_PASSWORD`. Dashboard pages and API routes are protected with HTTP Basic Auth. Production startup returns 503 when these credentials are missing.

## Configure one target

The Devtools graph endpoint and the application's HTTP/OpenAPI endpoint can be different ports. For GigFlex local, Devtools uses port 8000 while the NestJS HTTP server defaults to port 8080:

```env
DEVTOOLS_TARGET_NAME=GigFlex Local
DEVTOOLS_TARGET_URL=http://127.0.0.1:8000
DEVTOOLS_API_BASE_URL=http://127.0.0.1:8080
DEVTOOLS_OPENAPI_URL=http://127.0.0.1:8080/api/docs-json
```

The graph collector requests:

```
GET {DEVTOOLS_TARGET_URL}/inspector/graph/snapshot
```

The Routes Explorer requests the configured `DEVTOOLS_OPENAPI_URL`. If it is omitted, the collector falls back to `{DEVTOOLS_TARGET_URL}/api/docs-json`.

The graph collector sends `Origin: https://devtools.nestjs.com` because the official integration validates request origins. It never calls `POST /inspector/graph/interact`.

## Configure multiple targets

Set `DEVTOOLS_TARGETS` as a JSON array in the dashboard server environment:

```env
DEVTOOLS_TARGETS=[{"id":"gigflex-local","name":"GigFlex Local","url":"http://127.0.0.1:8000","openApiUrl":"http://127.0.0.1:8080/api/docs-json"},{"id":"gigflex-staging","name":"GigFlex Staging","url":"https://devtools-staging.example.com","openApiUrl":"https://api-staging.example.com/api/docs-json","apiKey":"YOUR_REVERSE_PROXY_BEARER_TOKEN"}]
```

For a Swagger endpoint protected with HTTP Basic Auth, add `swaggerUsername` and `swaggerPassword` to that target entry. These credentials stay server-side. The `apiKey` Bearer token is also sent to the OpenAPI endpoint when Basic Auth is not configured.

The sidebar project selector stores the selected target in an HTTP-only, SameSite cookie. Secrets are never returned to the browser.

## Architecture Time Machine

Architecture history uses Upstash Redis REST storage. Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the dashboard server environment (for example, Vercel Project Settings → Environment Variables). The dashboard captures a snapshot only when **Capture snapshot** is clicked; it does not automatically poll or write snapshots. The latest 50 snapshots are retained per target. API telemetry also uses this Upstash database and retains the latest 1,000 metric batches per target. The comparison matches nodes by graph node ID and relationships by source/target IDs. Renamed or regenerated IDs can therefore appear as a removal plus an addition. History is optional; without the two Upstash variables, the Time Machine page reports that storage is not configured. The history API is protected by the same dashboard authentication as the other pages.

## Architecture Report

Open **Architecture Report** from the sidebar to generate a fresh read-only report for the selected target. Export Markdown for human-readable sharing or JSON for downstream processing. Exports contain graph node IDs, labels, kinds, and relationships plus audit findings; raw provider metadata and credentials are excluded.

## Public endpoint deployment

- Use HTTPS for remote targets.
- Put Devtools behind a reverse proxy, VPN, or private network.
- Require authentication at the proxy. The NestJS Devtools integration does not provide API-key authentication for the snapshot endpoint itself.
- Do not expose the Devtools port directly to the public internet.
- Protect the dashboard itself with `DASHBOARD_USERNAME` and `DASHBOARD_PASSWORD`.
- Browser CORS is not required because collectors run server-side.
- Arbitrary browser-provided target URLs are not accepted.

Routes Explorer reads the generated OpenAPI document and can execute selected API operations directly from the browser. Global auth headers are held in page memory only, and mutating methods require confirmation. Cross-origin targets must allow the dashboard origin through CORS. Swagger must be enabled on the NestJS HTTP application. Remote HTTP URLs are rejected; plain HTTP is allowed only for loopback development targets.

## Limitations

This MVP is read-only. It does not provide API request execution, CPU/memory metrics, distributed tracing, automatic health polling, user management, or persistent storage for other dashboard data. Architecture Time Machine is the exception: it stores explicitly captured graph snapshots in configured Upstash Redis. Runtime Health currently checks only the Devtools snapshot endpoint; it is not an application business-health probe. Impact Analysis follows the edge direction serialized in the graph and should be treated as a structural exploration aid, not proof of runtime execution or business impact.


## API Health & Performance

The API Health page is fed by request instrumentation inside the NestJS application; it does not infer production traffic from Swagger or synthetic dashboard polling. Configure `NESTLENS_METRICS_TOKEN` in the dashboard environment and set the same secret in the NestJS application. The token-authenticated ingestion route is `POST /api/metrics/ingest`; it is excluded from dashboard Basic Auth because the agent authenticates with its own Bearer token. The read endpoint remains protected by dashboard Basic Auth.

Configure the dashboard environment:

```env
NESTLENS_METRICS_TOKEN=use-a-long-random-secret
UPSTASH_REDIS_REST_URL=https://...
UPSTASH_REDIS_REST_TOKEN=...
```

Copy `integrations/nestjs/nestlens-metrics.middleware.ts` into your NestJS application (or adapt it to your shared integration package). Install `@nestjs/common` and `express` types as usual. Register the middleware in an application module:

```ts
import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { NestLensMetricsMiddleware } from "./nestlens-metrics.middleware";

@Module({
  providers: [NestLensMetricsMiddleware]
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(NestLensMetricsMiddleware).forRoutes("*");
  }
}
```

Set these environment variables in the NestJS application:

```env
NESTLENS_METRICS_URL=https://YOUR-DASHBOARD-DOMAIN/api/metrics/ingest
NESTLENS_METRICS_TOKEN=the-same-secret-as-the-dashboard
NESTLENS_TARGET_ID=default
```

For multiple targets, set `NESTLENS_TARGET_ID` to the matching `id` in `DEVTOOLS_TARGETS`. The middleware batches every 10 seconds, captures normalized route + method, request count, HTTP 5xx count, total duration, and up to 200 latency samples per route per batch. It does not record request bodies, query strings, headers, user identifiers, or response payloads. Failed telemetry delivery is logged and dropped; application requests are never blocked waiting for the dashboard. The dashboard refreshes every 15 seconds and shows P50/P95/P99 from retained latency samples, weighted average latency, error rate, and window-average throughput.

The MVP retains the latest 1,000 batches per target in Upstash. If Upstash is not configured, the dashboard can still load but ingestion returns HTTP 503. The integration example is framework middleware; review its route matching and excluded paths for your application before enabling it in production.
