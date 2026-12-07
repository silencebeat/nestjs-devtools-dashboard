import "server-only";
import { cookies } from "next/headers";

export type DevtoolsTarget = {
  id: string;
  name: string;
  url: string;
  apiKey?: string;
  swaggerUsername?: string;
  swaggerPassword?: string;
  openApiUrl?: string;
  openApiToken?: string;
  apiBaseUrl?: string;
  healthCheckPath?: string;
  snapshotUrl?: string;
  snapshotToken?: string;
};

export type NormalizedNode = {
  id: string;
  label: string;
  kind: string;
  metadata: Record<string, unknown>;
};

export type NormalizedEdge = { id: string; source: string; target: string; metadata: Record<string, unknown> };

export type NormalizedGraph = {
  nodes: NormalizedNode[];
  edges: NormalizedEdge[];
  raw: unknown;
};

const MAX_RESPONSE_BYTES = 5_000_000;

async function readJsonResponse(response: Response, label: string): Promise<unknown> {
  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > MAX_RESPONSE_BYTES) throw new Error(`${label} exceeds the 5 MB limit.`);

  const reader = response.body?.getReader();
  if (!reader) throw new Error(`${label} returned an empty response.`);

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error(`${label} exceeds the 5 MB limit.`);
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(combined));
  } catch {
    throw new Error(`${label} did not return valid JSON.`);
  }
  return parsed;
}

function parseTargets(): DevtoolsTarget[] {
  const rawTargets = process.env.DEVTOOLS_TARGETS;
  if (rawTargets) {
    const parsed: unknown = JSON.parse(rawTargets);
    if (!Array.isArray(parsed)) throw new Error("DEVTOOLS_TARGETS must be a JSON array");
    const targets = parsed.map((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`Invalid DEVTOOLS_TARGETS entry at index ${index}`);
      }
      const target = item as Partial<DevtoolsTarget>;
      if (typeof target.id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(target.id) ||
          typeof target.name !== "string" || !target.name.trim() || target.name.length > 120 ||
          typeof target.url !== "string" || !target.url.trim()) {
        throw new Error(`Invalid DEVTOOLS_TARGETS entry at index ${index}: id, name, and url are required`);
      }
      for (const key of ["apiKey", "openApiUrl", "openApiToken", "swaggerUsername", "swaggerPassword", "apiBaseUrl", "healthCheckPath", "snapshotUrl", "snapshotToken"] as const) {
        if (target[key] !== undefined && typeof target[key] !== "string") {
          throw new Error(`Invalid ${key} for DEVTOOLS_TARGETS entry at index ${index}`);
        }
      }
      if (Boolean(target.swaggerUsername) !== Boolean(target.swaggerPassword)) {
        throw new Error(`Both swaggerUsername and swaggerPassword must be configured for target ${target.id}`);
      }
      validateTargetUrl(target.url);
      if (target.apiBaseUrl) validateTargetUrl(target.apiBaseUrl);
      if (target.snapshotUrl) validateTargetUrl(target.snapshotUrl);
      if (target.healthCheckPath && (!target.healthCheckPath.startsWith("/") || target.healthCheckPath.startsWith("//") || target.healthCheckPath.includes("?") || target.healthCheckPath.includes("#"))) {
        throw new Error(`Invalid healthCheckPath for DEVTOOLS_TARGETS entry ${target.id}`);
      }
      if (target.openApiUrl) validateOpenApiUrl(target.openApiUrl);
      return {
        id: target.id,
        name: target.name.trim(),
        url: target.url.replace(/\/+$/, ""),
        apiKey: target.apiKey,
        openApiUrl: target.openApiUrl,
        openApiToken: target.openApiToken,
        apiBaseUrl: target.apiBaseUrl,
        healthCheckPath: target.healthCheckPath || "/health",
        snapshotUrl: target.snapshotUrl,
        snapshotToken: target.snapshotToken,
        swaggerUsername: target.swaggerUsername,
        swaggerPassword: target.swaggerPassword
      };
    });
    const ids = new Set<string>();
    for (const target of targets) {
      if (ids.has(target.id)) throw new Error(`Duplicate Devtools target id: ${target.id}`);
      ids.add(target.id);
    }
    return targets;
  }

  const url = process.env.DEVTOOLS_TARGET_URL;
  if (!url) return [];
  validateTargetUrl(url);
  if (process.env.DEVTOOLS_API_BASE_URL) validateTargetUrl(process.env.DEVTOOLS_API_BASE_URL);
  const healthCheckPath = process.env.DEVTOOLS_HEALTH_CHECK_PATH || "/health";
  if (!healthCheckPath.startsWith("/") || healthCheckPath.startsWith("//") || healthCheckPath.includes("?") || healthCheckPath.includes("#")) {
    throw new Error("DEVTOOLS_HEALTH_CHECK_PATH must be a local path without query parameters or fragments.");
  }
  if (process.env.DEVTOOLS_OPENAPI_URL) validateOpenApiUrl(process.env.DEVTOOLS_OPENAPI_URL);
  if (Boolean(process.env.DEVTOOLS_SWAGGER_USERNAME) !== Boolean(process.env.DEVTOOLS_SWAGGER_PASSWORD)) {
    throw new Error("Both DEVTOOLS_SWAGGER_USERNAME and DEVTOOLS_SWAGGER_PASSWORD must be configured.");
  }
  return [{
    id: "default",
    name: process.env.DEVTOOLS_TARGET_NAME || "NestJS application",
    url: url.replace(/\/+$/, ""),
    apiKey: process.env.DEVTOOLS_TARGET_API_KEY,
    openApiUrl: process.env.DEVTOOLS_OPENAPI_URL,
    openApiToken: process.env.DEVTOOLS_OPENAPI_TOKEN,
    apiBaseUrl: process.env.DEVTOOLS_API_BASE_URL,
    healthCheckPath: process.env.DEVTOOLS_HEALTH_CHECK_PATH || "/health",
    snapshotUrl: process.env.DEVTOOLS_SNAPSHOT_URL,
    snapshotToken: process.env.DEVTOOLS_SNAPSHOT_TOKEN,
    swaggerUsername: process.env.DEVTOOLS_SWAGGER_USERNAME,
    swaggerPassword: process.env.DEVTOOLS_SWAGGER_PASSWORD
  }];
}

function validateOpenApiUrl(value: string) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("OpenAPI URL must use HTTP or HTTPS");
  if (url.username || url.password || url.search || url.hash) throw new Error("OpenAPI URL cannot contain credentials, query parameters, or fragments");
  const localHosts = ["localhost", "127.0.0.1", "::1"];
  if (url.protocol === "http:" && !localHosts.includes(url.hostname)) throw new Error("Remote OpenAPI URLs must use HTTPS");
}

function validateTargetUrl(value: string) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Devtools target must use HTTP or HTTPS");
  if (url.username || url.password) throw new Error("Do not embed credentials in the target URL");
  if (url.search || url.hash) throw new Error("Do not put tokens or query parameters in the target URL; use apiKey instead.");
  const localHosts = ["localhost", "127.0.0.1", "::1"];
  if (url.protocol === "http:" && !localHosts.includes(url.hostname)) {
    throw new Error("Remote Devtools targets must use HTTPS");
  }
}

export function getDevtoolsTargets() {
  return parseTargets().map(({ id, name, url }) => ({ id, name, url }));
}

export async function checkApplicationHealth(targetId?: string) {
  const targets = parseTargets();
  const selectedTargetId = targetId ?? (await cookies()).get("devtools-target")?.value;
  const target = targets.find((item) => item.id === (selectedTargetId || targets[0]?.id));
  const checkedAt = new Date().toISOString();
  if (!target) throw new Error("No Devtools target configured.");
  if (!target.apiBaseUrl) {
    return { status: "unconfigured" as const, target: { id: target.id, name: target.name }, latencyMs: null, statusCode: null, checkedAt, error: "Set apiBaseUrl (or DEVTOOLS_API_BASE_URL) to enable application health checks." };
  }

  const endpoint = new URL(target.healthCheckPath || "/health", target.apiBaseUrl.endsWith("/") ? target.apiBaseUrl : `${target.apiBaseUrl}/`);
  const headers: Record<string, string> = { Accept: "application/json" };
  if (target.swaggerUsername && target.swaggerPassword) {
    headers.Authorization = `Basic ${Buffer.from(`${target.swaggerUsername}:${target.swaggerPassword}`).toString("base64")}`;
  } else if (target.apiKey) {
    headers.Authorization = `Bearer ${target.apiKey}`;
  }

  const startedAt = performance.now();
  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(5000)
    });
    const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
    if (response.status >= 300 && response.status < 400) {
      return { status: "down" as const, target: { id: target.id, name: target.name }, latencyMs, statusCode: response.status, checkedAt, error: "Health endpoint redirected; redirects are disabled." };
    }
    return {
      status: response.ok ? "up" as const : "down" as const,
      target: { id: target.id, name: target.name },
      latencyMs,
      statusCode: response.status,
      checkedAt,
      error: response.ok ? undefined : `Health endpoint returned HTTP ${response.status}.`
    };
  } catch (error) {
    const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
    return {
      status: "down" as const,
      target: { id: target.id, name: target.name },
      latencyMs,
      statusCode: null,
      checkedAt,
      error: error instanceof Error ? error.message : "Health endpoint request failed."
    };
  }
}

export async function fetchDevtoolsSnapshot(targetId?: string) {
  const targets = parseTargets();
  const selectedTargetId = targetId ?? (await cookies()).get("devtools-target")?.value;
  const target = targets.find((item) => item.id === (selectedTargetId || targets[0]?.id));
  if (!target) throw new Error("No Devtools target configured. Set DEVTOOLS_TARGET_URL or DEVTOOLS_TARGETS.");

  // When configured, use the authenticated application-side proxy (e.g. Cloud Run :8080)
  // instead of reaching the Devtools introspection listener directly.
  const snapshotUrl = target.snapshotUrl || process.env.DEVTOOLS_SNAPSHOT_URL;
  const snapshotToken = target.snapshotToken || process.env.DEVTOOLS_SNAPSHOT_TOKEN;
  const endpoint = snapshotUrl || `${target.url}/inspector/graph/snapshot`;
  const headers: Record<string, string> = { Accept: "application/json" };

  if (snapshotUrl) {
    if (!snapshotToken) throw new Error("DEVTOOLS_SNAPSHOT_TOKEN is required when DEVTOOLS_SNAPSHOT_URL is configured.");
    headers.Authorization = `Bearer ${snapshotToken}`;
  } else {
    // The integration validates Origin even for server-to-server requests.
    headers.Origin = "https://devtools.nestjs.com";
    if (target.apiKey) headers.Authorization = `Bearer ${target.apiKey}`;
  }

  const response = await fetch(endpoint, {
    method: "GET",
    headers,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(7000)
  });

  if (response.status >= 300 && response.status < 400) throw new Error("Devtools endpoint redirected the request; redirects are disabled for security.");
  if (!response.ok) throw new Error(`Devtools endpoint returned HTTP ${response.status}`);
  const raw = await readJsonResponse(response, "Devtools snapshot");
  return { target: { id: target.id, name: target.name, url: target.url }, graph: normalizeGraph(raw) };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function values(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return Object.values(value as Record<string, unknown>);
  return [];
}

export function normalizeGraph(raw: unknown): NormalizedGraph {
  const root = asRecord(raw);
  const graph = asRecord(root.graph ?? root);
  const rawNodes = values(graph.nodes ?? root.nodes);
  const rawEdges = values(graph.edges ?? root.edges);

  const nodes: NormalizedNode[] = rawNodes.map((item, index) => {
    const node = asRecord(item);
    const metadata = asRecord(node.metadata);
    const id = String(node.id ?? Object.keys(asRecord(graph.nodes))[index] ?? index);
    const label = String(node.label ?? metadata.label ?? node.name ?? id);
    const kind = String(metadata.classType ?? metadata.type ?? node.type ?? "unknown").toLowerCase();
    return { id, label, kind, metadata };
  });

  const edges: NormalizedEdge[] = rawEdges.map((item, index) => {
    const edge = asRecord(item);
    return {
      id: String(edge.id ?? index),
      source: String(edge.source ?? edge.from ?? ""),
      target: String(edge.target ?? edge.to ?? ""),
      metadata: asRecord(edge.metadata)
    };
  }).filter((edge) => edge.source && edge.target);

  return { nodes, edges, raw };
}

export function graphToFlow(graph: NormalizedGraph) {
  const count = Math.max(graph.nodes.length, 1);
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
  const nodes = graph.nodes.map((node, index) => ({
    id: node.id,
    type: "module",
    position: { x: (index % columns) * 250, y: Math.floor(index / columns) * 125 },
    data: { label: node.label, meta: node.kind, kind: node.kind === "module" ? "root" : "module" }
  }));
  const edges = graph.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    animated: false
  }));
  return { nodes, edges };
}

export function summarizeGraph(graph: NormalizedGraph) {
  const moduleNodes = graph.nodes.filter((node) => node.kind.includes("module"));
  const providerNodes = graph.nodes.filter((node) => node.kind.includes("provider") || node.kind.includes("injectable"));
  const controllerNodes = graph.nodes.filter((node) => node.kind.includes("controller"));
  const knownIds = new Set(graph.nodes.map((node) => node.id));
  const validEdges = graph.edges.filter((edge) => knownIds.has(edge.source) && knownIds.has(edge.target));
  return { modules: moduleNodes, providers: providerNodes, controllers: controllerNodes, edges: validEdges, nodeCount: graph.nodes.length };
}


export type NormalizedRoute = {
  id: string;
  path: string;
  method: string;
  summary: string;
  description: string;
  operationId: string;
  tags: string[];
  deprecated: boolean;
  auth: string[];
  parameters: { name: string; in: string; required: boolean; description: string; type: string }[];
  requestBody: string[];
  responses: { status: string; description: string }[];
};

function openApiRecord(value: unknown): Record<string, unknown> {
  return asRecord(value);
}

export async function fetchDevtoolsRoutes(targetId?: string) {
  const targets = parseTargets();
  const selectedTargetId = targetId ?? (await cookies()).get("devtools-target")?.value;
  const target = targets.find((item) => item.id === (selectedTargetId || targets[0]?.id));
  if (!target) throw new Error("No Devtools target configured. Set DEVTOOLS_TARGET_URL or DEVTOOLS_TARGETS.");

  const headers: Record<string, string> = { Accept: "application/json" };
  if (target.openApiToken) {
    headers.Authorization = `Bearer ${target.openApiToken}`;
  } else if (target.swaggerUsername && target.swaggerPassword) {
    headers.Authorization = `Basic ${Buffer.from(`${target.swaggerUsername}:${target.swaggerPassword}`).toString("base64")}`;
  } else if (target.apiKey) {
    headers.Authorization = `Bearer ${target.apiKey}`;
  }
  const openApiUrl = target.openApiUrl || `${target.url}/api/docs-json`;
  const response = await fetch(openApiUrl, {
    method: "GET",
    headers,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(7000)
  });
  if (response.status >= 300 && response.status < 400) throw new Error("Swagger endpoint redirected the request; redirects are disabled for security.");
  if (response.status === 401 || response.status === 403) throw new Error("OpenAPI endpoint requires authentication. Configure openApiToken (Bearer), or swaggerUsername and swaggerPassword (Basic Auth), for this target.");
  if (response.status === 404) throw new Error("Swagger JSON endpoint not found at /api/docs-json. Enable Swagger in the NestJS application.");
  if (!response.ok) throw new Error(`Swagger endpoint returned HTTP ${response.status}`);

  const document = await readJsonResponse(response, "Swagger document");

  const root = openApiRecord(document);
  const paths = openApiRecord(root.paths);
  const methods = new Set(["get", "post", "put", "patch", "delete", "options", "head", "trace"]);
  const routes: NormalizedRoute[] = [];
  for (const [path, pathItemValue] of Object.entries(paths)) {
    const pathItem = openApiRecord(pathItemValue);
    const pathParameters = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];
    for (const [method, operationValue] of Object.entries(pathItem)) {
      if (!methods.has(method.toLowerCase())) continue;
      const operation = openApiRecord(operationValue);
      const parameters = [...pathParameters, ...(Array.isArray(operation.parameters) ? operation.parameters : [])]
        .map((parameterValue) => {
          const parameter = openApiRecord(parameterValue);
          const schema = openApiRecord(parameter.schema);
          return {
            name: String(parameter.name ?? "unknown"),
            in: String(parameter.in ?? "query"),
            required: Boolean(parameter.required),
            description: String(parameter.description ?? ""),
            type: String(schema.type ?? schema.format ?? "unknown")
          };
        });
      const requestBody = openApiRecord(operation.requestBody);
      const bodyContent = openApiRecord(requestBody.content);
      const responsesObject = openApiRecord(operation.responses);
      const responses = Object.entries(responsesObject).map(([status, value]) => ({
        status,
        description: String(openApiRecord(value).description ?? "")
      }));
      const security = Array.isArray(operation.security) ? operation.security : Array.isArray(root.security) ? root.security : [];
      const auth = [...new Set(security.flatMap((item) => Object.keys(openApiRecord(item))))];
      const tags = Array.isArray(operation.tags) ? operation.tags.map(String) : ["Untagged"];
      routes.push({
        id: `${method.toUpperCase()} ${path}`,
        path,
        method: method.toUpperCase(),
        summary: String(operation.summary ?? operation.operationId ?? ""),
        description: String(operation.description ?? ""),
        operationId: String(operation.operationId ?? ""),
        tags,
        deprecated: Boolean(operation.deprecated),
        auth,
        parameters,
        requestBody: Object.keys(bodyContent),
        responses
      });
    }
  }
  routes.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));

  // The Devtools listener and the application API may use different ports.
  // Keep the browser execution base explicitly configurable and trusted via env.
  const apiBaseUrl = target.apiBaseUrl || process.env.DEVTOOLS_API_BASE_URL || target.url;
  validateTargetUrl(apiBaseUrl);
  const configuredApiUrl = new URL(apiBaseUrl);
  const serverEntries = Array.isArray(root.servers) ? root.servers : [];
  const serverUrl = serverEntries.length > 0 ? openApiRecord(serverEntries[0]).url : undefined;
  let executionBaseUrl = apiBaseUrl;
  if (typeof serverUrl === "string" && serverUrl.trim()) {
    const resolvedServer = new URL(serverUrl, apiBaseUrl.endsWith("/") ? apiBaseUrl : `${apiBaseUrl}/`);
    if (resolvedServer.origin !== configuredApiUrl.origin) {
      throw new Error("The OpenAPI server URL points to a different origin than DEVTOOLS_API_BASE_URL. Configure the correct API base URL before executing requests.");
    }
    executionBaseUrl = resolvedServer.toString().replace(/\/$/, "");
  }

  return {
    target: { id: target.id, name: target.name, url: target.url },
    executionBaseUrl,
    title: String(openApiRecord(root.info).title ?? "API"),
    version: String(openApiRecord(root.info).version ?? ""),
    routes,
    fetchedAt: new Date().toISOString()
  };
}
