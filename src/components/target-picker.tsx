"use client";

import { useEffect, useState } from "react";

type Target = { id: string; name: string; url: string };

export function TargetPicker() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [selected, setSelected] = useState("");

  useEffect(() => {
    void fetch("/api/targets").then((response) => response.json()).then((data: { targets?: Target[] }) => {
      const items = data.targets ?? [];
      setTargets(items);
      setSelected(items[0]?.id ?? "");
    }).catch(() => setTargets([]));
  }, []);

  if (!targets.length) return <div className="project-switcher"><span className="project-avatar">N</span><span><strong>No target configured</strong><small>Set DEVTOOLS_TARGET_URL</small></span></div>;

  return <label className="project-switcher target-switcher"><span className="project-avatar">N</span><span className="target-select-wrap"><strong>Project source</strong><select aria-label="Select NestJS project" value={selected} onChange={(event) => { setSelected(event.target.value); window.location.href = `/?target=${encodeURIComponent(event.target.value)}`; }}>{targets.map((target) => <option key={target.id} value={target.id}>{target.name}</option>)}</select></span></label>;
}
