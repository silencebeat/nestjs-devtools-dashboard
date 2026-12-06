"use client";

import { useEffect, useState } from "react";

type Target = { id: string; name: string; url: string };

export function TargetPicker() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [selected, setSelected] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/targets").then((response) => response.json()).then((data: { targets?: Target[]; selectedTargetId?: string }) => {
      const items = data.targets ?? [];
      setTargets(items);
      setSelected(data.selectedTargetId || items[0]?.id || "");
    }).catch(() => setTargets([]));
  }, []);

  async function changeTarget(id: string) {
    setSelected(id);
    setSaving(true);
    try {
      const response = await fetch("/api/target", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      if (!response.ok) throw new Error("Unable to save target");
      window.location.reload();
    } finally {
      setSaving(false);
    }
  }

  if (!targets.length) return <div className="project-switcher"><span className="project-avatar">N</span><span><strong>No target configured</strong><small>Set DEVTOOLS_TARGET_URL</small></span></div>;

  return <label className="project-switcher target-switcher"><span className="project-avatar">N</span><span className="target-select-wrap"><strong>PROJECT SOURCE</strong><select aria-label="Select NestJS project" value={selected} disabled={saving} onChange={(event) => void changeTarget(event.target.value)}>{targets.map((target) => <option key={target.id} value={target.id}>{target.name}</option>)}</select></span></label>;
}
