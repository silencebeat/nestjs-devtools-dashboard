"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

type Status = { target?: { id: string; name: string }; graph?: { nodes: unknown[]; edges: unknown[] }; fetchedAt?: string; error?: string };

export function ConnectionStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);

  const check = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/snapshot", { cache: "no-store" });
      const body = await response.json() as Status;
      setStatus(body);
    } catch {
      setStatus({ error: "Dashboard API is unavailable" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void check(); }, [check]);

  return <div className="connection-status">
    <span className={`status-dot ${status?.error ? "warning-dot" : status ? "connected-dot" : ""}`} />
    <span>{loading ? "Checking connection…" : status?.error ? status.error : `Connected · ${status?.target?.name}`}</span>
    <button type="button" onClick={() => void check()} disabled={loading} aria-label="Refresh connection"><RefreshCw size={13} /></button>
  </div>;
}
