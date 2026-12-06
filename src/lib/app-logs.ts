import "server-only";

export type AppLog = {
  id: string; targetId: string; timestamp: string;
  severity: "DEBUG" | "INFO" | "WARNING" | "ERROR" | "FATAL";
  message: string; context?: string; stack?: string;
};

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Logs storage is not configured.");
  return { url, token };
}

async function redisCommand<T>(command: (string | number)[]) {
  const { url, token } = redisConfig();
  const response = await fetch(url, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command), cache: "no-store", signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error(`Logs storage returned HTTP ${response.status}`);
  const payload = await response.json() as { result?: T; error?: string };
  if (payload.error) throw new Error(payload.error);
  return payload.result as T;
}

const key = (targetId: string) => `nestlens:app-logs:${targetId}`;

export async function storeLogs(targetId: string, logs: AppLog[]) {
  if (!logs.length) return;
  await redisCommand(["LPUSH", key(targetId), JSON.stringify(logs)]);
  await redisCommand(["LTRIM", key(targetId), 0, 999]);
  await redisCommand(["EXPIRE", key(targetId), 604800]);
}

export async function readLogs(targetId: string, limit = 300) {
  const rows = await redisCommand<string[]>(["LRANGE", key(targetId), 0, Math.max(0, Math.min(limit, 1000) - 1)]);
  return (rows ?? []).flatMap(row => {
    try {
      const batch = JSON.parse(row) as AppLog[];
      return Array.isArray(batch) ? batch.filter(log => log && log.targetId === targetId) : [];
    } catch { return []; }
  }).slice(0, 1000);
}
