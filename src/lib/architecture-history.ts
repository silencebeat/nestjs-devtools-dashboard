import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { NormalizedGraph } from "@/lib/devtools";

export type ArchitectureSnapshot = {
  id: string;
  targetId: string;
  targetName: string;
  capturedAt: string;
  nodeCount: number;
  edgeCount: number;
  checksum: string;
  graph: Pick<NormalizedGraph, "nodes" | "edges">;
};

const MAX_SNAPSHOTS = 50;

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Architecture history is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
  return { url, token };
}

async function redisCommand<T>(command: (string | number)[]) {
  const { url, token } = redisConfig();
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error(`Architecture history storage returned HTTP ${response.status}`);
  const payload = await response.json() as { result?: T; error?: string };
  if (payload.error) throw new Error(payload.error);
  return payload.result as T;
}

function indexKey(targetId: string) { return `nestlens:history:${targetId}`; }
function snapshotKey(targetId: string, id: string) { return `nestlens:snapshot:${targetId}:${id}`; }

export async function saveArchitectureSnapshot(target: { id: string; name: string }, graph: NormalizedGraph) {
  const capturedAt = new Date().toISOString();
  const checksum = createHash("sha256").update(JSON.stringify({ nodes: graph.nodes, edges: graph.edges })).digest("hex");
  const id = `${Date.now()}-${randomUUID()}`;
  const snapshot: ArchitectureSnapshot = {
    id, targetId: target.id, targetName: target.name, capturedAt,
    nodeCount: graph.nodes.length, edgeCount: graph.edges.length, checksum,
    graph: { nodes: graph.nodes, edges: graph.edges }
  };
  await redisCommand(["SET", snapshotKey(target.id, id), JSON.stringify(snapshot), "EX", 31536000]);
  await redisCommand(["ZADD", indexKey(target.id), Date.now(), id]);
  await redisCommand(["ZREMRANGEBYRANK", indexKey(target.id), 0, -((MAX_SNAPSHOTS + 1))]);
  return snapshot;
}

export async function listArchitectureSnapshots(targetId: string, limit = 20) {
  const ids = await redisCommand<string[]>(["ZREVRANGE", indexKey(targetId), 0, Math.max(0, Math.min(limit, MAX_SNAPSHOTS) - 1)]);
  if (!ids?.length) return [];
  const snapshots = await Promise.all(ids.map(async id => {
    const raw = await redisCommand<string | null>(["GET", snapshotKey(targetId, id)]);
    if (!raw) return null;
    try { return JSON.parse(raw) as ArchitectureSnapshot; } catch { return null; }
  }));
  return snapshots.filter((item): item is ArchitectureSnapshot => item !== null);
}

export function compareArchitectureSnapshots(older: ArchitectureSnapshot, newer: ArchitectureSnapshot) {
  const oldNodes = new Map(older.graph.nodes.map(node => [node.id, node]));
  const newNodes = new Map(newer.graph.nodes.map(node => [node.id, node]));
  const edgeKey = (edge: { source: string; target: string }) => `${edge.source}\u0000${edge.target}`;
  const oldEdges = new Map(older.graph.edges.map(edge => [edgeKey(edge), edge]));
  const newEdges = new Map(newer.graph.edges.map(edge => [edgeKey(edge), edge]));
  const addedNodes = [...newNodes.values()].filter(node => !oldNodes.has(node.id));
  const removedNodes = [...oldNodes.values()].filter(node => !newNodes.has(node.id));
  const addedEdges = [...newEdges.values()].filter(edge => !oldEdges.has(edgeKey(edge)));
  const removedEdges = [...oldEdges.values()].filter(edge => !newEdges.has(edgeKey(edge)));
  return {
    from: older, to: newer,
    summary: { addedNodes: addedNodes.length, removedNodes: removedNodes.length, addedEdges: addedEdges.length, removedEdges: removedEdges.length },
    addedNodes, removedNodes, addedEdges, removedEdges
  };
}
