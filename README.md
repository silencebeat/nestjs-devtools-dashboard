# NestLens — Self-hosted NestJS Devtools Dashboard

A self-hostable dashboard for reading and exploring NestJS Devtools runtime graph snapshots.

## Current MVP

- Next.js App Router + TypeScript
- Overview with live module/provider/controller/edge counts
- Module Explorer
- Interactive Dependency Graph (React Flow)
- Provider Explorer
- Routes Explorer powered by the NestJS Swagger / OpenAPI JSON document (`GET /api/docs-json`)
- Search and filter routes by path, method, and tag; inspect parameters, auth schemes, request content types, and response descriptions
- Multiple configurable NestJS targets
- Server-side snapshot proxy
- Local and public HTTPS endpoint support

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.\n\nFor production, set `DASHBOARD_USERNAME` and `DASHBOARD_PASSWORD`. All dashboard pages and API routes are protected with HTTP Basic Auth. Production startup returns 503 when these credentials are missing.

## Configure one target

```env
DEVTOOLS_TARGET_NAME=GigFlex Local
DEVTOOLS_TARGET_URL=http://127.0.0.1:8000
```

The dashboard server requests:

```
GET {DEVTOOLS_TARGET_URL}/inspector/graph/snapshot
```

The collector sends the `Origin: https://devtools.nestjs.com` header because the official integration validates request origins. It never calls `POST /inspector/graph/interact`.

## Configure multiple targets

Set `DEVTOOLS_TARGETS` as a JSON array in the dashboard server environment:

```env
DEVTOOLS_TARGETS=[{"id":"gigflex-local","name":"GigFlex Local","url":"http://127.0.0.1:8000"},{"id":"gigflex-staging","name":"GigFlex Staging","url":"https://devtools-staging.example.com","apiKey":"YOUR_REVERSE_PROXY_BEARER_TOKEN"}]
```

The sidebar project selector stores the selected target in an HTTP-only, SameSite cookie. API keys remain server-side and are never returned to the browser.

## Public endpoint deployment

For a remote target:
- Use HTTPS.
- Put the introspection server behind a reverse proxy, VPN, or private network.
- Require authentication at that proxy. The NestJS Devtools integration does not provide API-key authentication for the snapshot endpoint itself.
- If the proxy uses Bearer authentication, configure `apiKey` on that target.
- Do not expose port 8000 directly to the public internet.\n- Protect the dashboard itself with `DASHBOARD_USERNAME` and `DASHBOARD_PASSWORD`; never deploy it publicly without credentials.
- The dashboard fetches snapshots server-side, so browser CORS is not required.

For targets whose Swagger JSON endpoint is protected with HTTP Basic Auth, add `swaggerUsername` and `swaggerPassword` to that target entry. These credentials stay server-side and are never returned to the browser.\n\nRoutes Explorer reads only the generated OpenAPI document at `/api/docs-json`. It does not invoke controllers or execute API operations. Swagger must be enabled in the NestJS target.\n\nThe dashboard endpoint is configured by the operator in the server environment. It is not accepted from arbitrary browser input, reducing SSRF exposure. Remote HTTP URLs are rejected; plain HTTP is allowed only for loopback development targets.

## Snapshot format

The collector currently normalizes the `nodes` and `edges` collections from the serialized graph. Metadata type names can differ between NestJS versions; the current Module and Provider views use metadata type labels and should be validated against each supported NestJS version.

## Limitations

This MVP is read-only and supports the graph snapshot endpoint only. Playground, graph interactions, architecture audit, snapshot history, user management, and persistent storage are not implemented yet.
