# NestLens — Self-hosted NestJS Devtools Dashboard

A self-hostable dashboard for exploring NestJS runtime architecture, API routes, application health, and HTTP performance.

## Features

- Live overview of modules, providers, controllers, and dependency graph
- Module and Provider Explorers
- Routes Explorer powered by Swagger / OpenAPI
- Architecture Audit and Impact Analysis
- Architecture Intelligence and Architecture Time Machine
- API Health & Performance (request volume, errors, throughput, latency percentiles)
- Architecture reports with Markdown and JSON exports
- Multiple configurable NestJS targets
- Server-side collectors; credentials are never sent to the browser

## Requirements

- Node.js 20 or newer
- npm
- A NestJS application integrated with the `nestlens-nestjs` SDK
- Upstash Redis REST credentials for persistent architecture history and telemetry

## Run the dashboard

Clone this repository and install its dependencies:

```bash
git clone https://github.com/silencebeat/nestjs-devtools-dashboard.git
cd nestjs-devtools-dashboard
npm install
cp .env.example .env.local
```

Edit `.env.local`, then start the development server:

```bash
npm run dev
```

Open http://localhost:3000.

For production, configure `DASHBOARD_USERNAME` and `DASHBOARD_PASSWORD`. Dashboard pages and browser-facing API routes are protected with HTTP Basic Auth. Production startup returns HTTP 503 when these credentials are missing.

## Integrate your NestJS backend

**The dashboard alone does not instrument your application.** Install the NestLens SDK in every NestJS backend you want to monitor.

From your NestJS backend repository, install the SDK directly from GitHub:

```bash
npm install github:silencebeat/nestlens-nestjs#main
```

The SDK package is not yet available on npm. Once it is published, the install command will be:

```bash
npm install nestlens-nestjs
```

The GitHub installation runs the package's `prepare` script to build the SDK before installing it.

The SDK currently requires Node.js 20+, NestJS 12, and the Express adapter (Fastify is not supported by the current middleware).

Register the module once in your root application module. For example, with `@nestjs/config`:

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestLensModule } from 'nestlens-nestjs';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    NestLensModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        endpoint: config.getOrThrow<string>('NESTLENS_URL'),
        token: config.getOrThrow<string>('NESTLENS_TOKEN'),
        targetId: config.getOrThrow<string>('NESTLENS_TARGET_ID'),
        metrics: true,
        logs: true,
        architecture: true,
        swagger: true,
      }),
    }),
  ],
})
export class AppModule {}
```

Add these variables to the NestJS backend's environment:

```env
NESTLENS_URL=http://localhost:3000
NESTLENS_TOKEN=use-the-same-long-random-secret-as-the-dashboard
NESTLENS_TARGET_ID=my-api
```

- `NESTLENS_URL` is the dashboard base URL, not an ingestion endpoint.
- `NESTLENS_TOKEN` must match the dashboard's `NESTLENS_TOKEN`.
- `NESTLENS_TARGET_ID` must match the target ID configured in the dashboard.
- Keep the token on the server. Never expose it in frontend code.

For a remote dashboard, use its HTTPS URL. If the backend and dashboard run in separate containers or hosts, use a hostname reachable from the backend instead of `localhost`.

### Enable Swagger / OpenAPI

If `swagger: true`, generate the Swagger document in your NestJS `main.ts` and register it with the SDK:

```typescript
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestLensOpenApiService } from 'nestlens-nestjs';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('My API')
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api', app, document);
  app.get(NestLensOpenApiService).setDocument(document);

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
```

The SDK serves the in-memory document at `GET /nestlens/openapi`, protected by the shared `NESTLENS_TOKEN`. The SDK does not install `@nestjs/swagger`; keep it as a dependency of your backend.

### Enable architecture snapshots

Install and configure NestJS Devtools separately in the backend, then keep its introspection port private. Set `architecture: true` in the SDK configuration. The SDK exposes an authenticated read-only proxy at `GET /nestlens/devtools/snapshot`; the dashboard can use this when the Devtools listener is not directly reachable.

Do not expose the Devtools introspection port directly to the public internet.

## Configure the dashboard target

Set the dashboard environment variables in `.env.local`.

For one local target:

```env
DEVTOOLS_TARGET_NAME=My API
DEVTOOLS_TARGET_URL=http://127.0.0.1:8000
DEVTOOLS_API_BASE_URL=http://127.0.0.1:8080
DEVTOOLS_HEALTH_CHECK_PATH=/health
DEVTOOLS_OPENAPI_URL=http://127.0.0.1:8080/nestlens/openapi

DASHBOARD_USERNAME=admin
DASHBOARD_PASSWORD=replace-with-a-long-random-password
NESTLENS_TOKEN=use-the-same-long-random-secret-as-the-backend

UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

The Devtools graph endpoint and NestJS HTTP endpoint may use different ports:

- `DEVTOOLS_TARGET_URL` points to the NestJS Devtools graph listener.
- `DEVTOOLS_API_BASE_URL` points to the NestJS application HTTP server.
- `DEVTOOLS_OPENAPI_URL` points to the SDK's OpenAPI endpoint when Swagger integration is enabled.
- `DEVTOOLS_SNAPSHOT_URL` is optional; use it when the SDK's authenticated snapshot proxy is reachable through a different URL.

For the SDK OpenAPI and snapshot endpoints, the dashboard sends the shared `NESTLENS_TOKEN` as a Bearer token. The same token is used for metrics and log ingestion. Do not create separate SDK tokens.

The graph collector requests:

```http
GET {DEVTOOLS_TARGET_URL}/inspector/graph/snapshot
```

It sends `Origin: https://devtools.nestjs.com` for compatibility with the official integration and does not call `POST /inspector/graph/interact`.

### Multiple targets

Alternatively, configure multiple backends using `DEVTOOLS_TARGETS`:

```env
DEVTOOLS_TARGETS=[{"id":"my-api","name":"My API","url":"http://127.0.0.1:8000","apiBaseUrl":"http://127.0.0.1:8080","healthCheckPath":"/health","openApiUrl":"http://127.0.0.1:8080/nestlens/openapi"},{"id":"staging-api","name":"Staging API","url":"https://devtools-staging.example.com","apiBaseUrl":"https://api-staging.example.com","openApiUrl":"https://api-staging.example.com/nestlens/openapi"}]
```

Set each backend's `NESTLENS_TARGET_ID` to the matching target `id`. All targets that use the SDK must share the configured dashboard token. Legacy Swagger endpoints can use `swaggerUsername` and `swaggerPassword`; `apiKey` is available for a reverse-proxy-protected legacy endpoint. Credentials remain server-side.

The sidebar target selector stores the selected target in an HTTP-only, SameSite cookie.

## Architecture Time Machine and telemetry storage

Architecture history and API telemetry use Upstash Redis REST. Create a Redis database at [Upstash](https://upstash.com/) and set both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the dashboard environment.

- Architecture snapshots are captured only when **Capture snapshot** is clicked.
- The latest 50 architecture snapshots are retained per target.
- The latest 1,000 telemetry batches are retained per target.
- Without Upstash configuration, the dashboard can run, but persistent history is unavailable and telemetry ingestion returns HTTP 503.

## API Health & Performance

The SDK collects aggregated request metrics and forwards NestJS logger events in batches. Metrics include HTTP method, normalized route, request count, HTTP 5xx count, aggregate duration, and up to 200 latency samples per endpoint per batch.

The SDK does not intentionally collect request/response bodies, query strings, headers, cookies, or user identifiers. Logs include message, timestamp, severity, context, and optional stack trace. Redaction is best-effort; do not log credentials, tokens, personal information, or request/response payloads.

The dashboard ingests metrics and logs at:

- `POST /api/metrics/ingest`
- `POST /api/logs/ingest`

The SDK authenticates these requests using the shared `NESTLENS_TOKEN`. The dashboard refreshes passive metrics every 15 seconds. Active health probes call the configured health path (default `/health`) every 60 seconds while the API Health page is open. The health endpoint must be implemented by the backend and return a 2xx status when healthy. Health-check history is session-only.

## Security recommendations

- Use HTTPS for remote dashboard and backend connections.
- Keep `NESTLENS_TOKEN`, dashboard credentials, and Redis credentials server-side.
- Put Devtools behind a reverse proxy, VPN, or private network.
- Do not expose the Devtools introspection port directly to the public internet.
- Protect the dashboard with `DASHBOARD_USERNAME` and `DASHBOARD_PASSWORD`.
- Browser CORS is not required for server-side dashboard collectors. Routes Explorer execution from the browser does require the backend to allow the dashboard origin.
- Arbitrary browser-provided target URLs are not accepted.

## Limitations

The dashboard does not currently provide CPU/memory metrics, distributed tracing, user management, or continuous health monitoring while the dashboard is closed. Continuous uptime monitoring requires an external uptime monitor or scheduled worker. Impact Analysis follows the edge direction serialized in the graph and should be treated as a structural exploration aid, not proof of runtime execution or business impact.

## License

See [LICENSE](./LICENSE) for license terms.
