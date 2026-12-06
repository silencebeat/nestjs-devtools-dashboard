import "server-only";

export type AppLog = {
  id: string;
  targetId: string;
  timestamp: string;
  severity: "DEBUG" | "INFO" | "WARNING" | "ERROR" | "FATAL";
  message: string;
  context?: string;
  stack?: string;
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
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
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
  const commands = logs.map(log => ["LPUSH", key(targetId), JSON.stringify(log)]);
  for (const command of commands) await redisCommand(command);
  await redisCommand(["LTRIM", key(targetId), 0, 4999]);
  await redisCommand(["EXPIRE", key(targetId), 604800]);
}

export async function readLogs(targetId: string, limit = 300) {
  const rows = await redisCommand<string[]>(["LRANGE", key(targetId), 0, Math.max(0, Math.min(limit, 1000) - 1)]);
  return (rows ?? []).flatMap(row => {
    try {
      const log = JSON.parse(row) as AppLog;
      return log.targetId === targetId ? [log] : [];
    } catch { return []; }
  });
}
