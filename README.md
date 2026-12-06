# NestLens — NestJS Devtools Dashboard

A self-hostable community dashboard for exploring NestJS application architecture.

> **Status: early MVP scaffold.** The current interface uses illustrative sample data. It is not yet connected to the NestJS introspection endpoint or a production collector.

## Features in this foundation

- Overview dashboard
- Module Explorer
- Interactive Dependency Graph (React Flow)
- Provider registry UI
- Collector connection settings placeholder
- Responsive application shell

## Stack

- Next.js App Router
- React + TypeScript
- React Flow (@xyflow/react)
- Lucide icons
- Custom CSS design system

## Requirements

- Node.js 20.9+
- npm

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Data status

All displayed counts, modules, providers and relationships are demo fixtures in `src/lib/mock-data.ts`. They are not extracted from GigFlex and must not be treated as real architecture findings.

## Planned integration

1. Define and validate a versioned payload contract for NestJS graph snapshots.
2. Build a collector adapter for the NestJS Devtools integration output.
3. Add a protected ingestion API and project registration.
4. Replace fixtures with persisted snapshots.
5. Add provider-level graph traversal, search, filtering and architecture checks.

The collector endpoint should remain private. Do not expose the NestJS introspection server directly to the public internet.

## License

TBD.
