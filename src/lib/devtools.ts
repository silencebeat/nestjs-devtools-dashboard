import "server-only";
import { cookies } from "next/headers";

export type DevtoolsTarget = {
  id: string;
  name: string;
  url: string;
  apiKey?: string;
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

function parseTargets(): DevtoolsTarget[] {
  const rawTargets = process.env.DEVTOOLS_TARGETS;
  if (rawTargets) {
    const parsed: unknown = JSON.parse(rawTargets);
    if (!Array.isArray(parsed)) throw new Error("DEVTOOLS_TARGETS must be a JSON array");
    return parsed.map((item, index) => {
      const target = item as Partial<DevtoolsTarget>;
      if (!target.id || !target.name || !target.url) throw new Error(`Invalid DEVTOOLS_TARGETS entry at index ${index}`);
      validateTargetUrl(target.url);
      return { id: target.id, name: target.name, url: target.url.replace(/\/+$/, ""), apiKey: target.apiKey };
    });
  }

  const url = process.env.DEVTOOLS_TARGET_URL;
  if (!url) return [];
  validateTargetUrl(url);
  return [{
    id: "default",
    name: process.env.DEVTOOLS_TARGET_NAME || "NestJS application",
    url: url.replace(/\/+$/, ""),
    apiKey: process.env.DEVTOOLS_TARGET_API_KEY
  }];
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

export async function fetchDevtoolsSnapshot(targetId?: string) {
  const targets = parseTargets();
  const selectedTargetId = targetId ?? (await cookies()).get("devtools-target")?.value;
  const target = targets.find((item) => item.id === (selectedTargetId || targets[0]?.id));
  if (!target) throw new Error("No Devtools target configured. Set DEVTOOLS_TARGET_URL or DEVTOOLS_TARGETS.");

  const endpoint = `${target.url}/inspector/graph/snapshot`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    // The integration validates Origin even for server-to-server requests.
    Origin: "https://devtools.nestjs.com"
  };
  if (target.apiKey) headers.Authorization = `Bearer ${target.apiKey}`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(7000)
  });

  if (response.status >= 300 && response.status < 400) throw new Error("Devtools endpoint redirected the request; redirects are disabled for security.");
  if (!response.ok) throw new Error(`Devtools endpoint returned HTTP ${response.status}`);
  const maxBytes = 5_000_000;
  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > maxBytes) throw new Error("Devtools snapshot exceeds the 5 MB limit.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Devtools endpoint returned an empty response.");
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new Error("Devtools snapshot exceeds the 5 MB limit.");
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) { combined.set(chunk, offset); offset += chunk.byteLength; }
  const text = new TextDecoder().decode(combined);
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("Devtools endpoint did not return valid JSON."); }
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
