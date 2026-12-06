"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, GitCommitHorizontal, History, RefreshCw, Save, ShieldCheck, Timer } from "lucide-react";

type Node = { id: string; label: string; kind: string };
type Edge = { id: string; source: string; target: string };
type Snapshot = { id: string; targetId: string; targetName: string; capturedAt: string; nodeCount: number; edgeCount: number; checksum: string; graph: { nodes: Node[]; edges: Edge[] } };
type HistoryPayload = { target: { id: string; name: string }; snapshots: Snapshot[] };
type Diff = { addedNodes: Node[]; removedNodes: Node[]; addedEdges: Edge[]; removedEdges: Edge[] };

function compare(oldSnapshot: Snapshot, newSnapshot: Snapshot): Diff {
  const oldNodes = new Set(oldSnapshot.graph.nodes.map(node => node.id));
  const newNodes = new Set(newSnapshot.graph.nodes.map(node => node.id));
  const edgeKey = (edge: Edge) => edge.source + "\u0000" + edge.target;
  const oldEdges = new Set(oldSnapshot.graph.edges.map(edgeKey));
  const newEdges = new Set(newSnapshot.graph.edges.map(edgeKey));
  return {
    addedNodes: newSnapshot.graph.nodes.filter(node => !oldNodes.has(node.id)),
    removedNodes: oldSnapshot.graph.nodes.filter(node => !newNodes.has(node.id)),
    addedEdges: newSnapshot.graph.edges.filter(edge => !oldEdges.has(edgeKey(edge))),
    removedEdges: oldSnapshot.graph.edges.filter(edge => !newEdges.has(edgeKey(edge)))
  };
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function ArchitectureHistory() {
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [capturing, setCapturing] = useState(false);
  const [olderId, setOlderId] = useState("");
  const [newerId, setNewerId] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/architecture-history", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to load snapshots");
      setData(body);
      setOlderId(current => current && body.snapshots.some((item: Snapshot) => item.id === current) ? current : body.snapshots[1]?.id ?? "");
      setNewerId(current => current && body.snapshots.some((item: Snapshot) => item.id === current) ? current : body.snapshots[0]?.id ?? "");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load architecture history"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const capture = async () => {
    setCapturing(true); setError("");
    try {
      const response = await fetch("/api/architecture-history", { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to capture snapshot");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to capture snapshot"); }
    finally { setCapturing(false); }
  };

  const older = data?.snapshots.find(item => item.id === olderId);
  const newer = data?.snapshots.find(item => item.id === newerId);
  const diff = useMemo(() => older && newer && older.id !== newer.id ? compare(older, newer) : null, [older, newer]);

  return <section className="page-content history-page">
    <style jsx global>{`
.history-page{padding-top:26px}.history-hero{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 20px;border:1px solid #293750;border-radius:10px;background:#111a2b;margin:5px 0 16px}.history-hero-copy{display:flex;align-items:center;gap:12px}.history-hero-icon{width:42px;height:42px;border-radius:9px;background:#1b2c4e;color:#a8baff;display:grid;place-items:center}.history-hero h3{margin:0 0 4px;font-size:13px;color:#e2eafa}.history-hero p{margin:0;font-size:10px;color:#91a0b5}.history-capture{height:36px;padding:0 12px;display:flex;align-items:center;gap:7px;border:1px solid #526aab;border-radius:7px;background:#263858;color:#dce6ff;font-size:10px;font-weight:600;cursor:pointer}.history-capture:disabled{opacity:.55;cursor:wait}.history-grid{display:grid;grid-template-columns:minmax(230px,.8fr) minmax(0,1.5fr);gap:13px}.history-panel{min-width:0;border:1px solid #293750;border-radius:9px;background:#111a2b;padding:14px}.history-panel>header{display:flex;align-items:center;justify-content:space-between;padding-bottom:11px;border-bottom:1px solid #293750}.history-panel>header strong{font-size:11px;color:#dce6f5}.history-panel>header span{font-size:9px;color:#8292a9}.history-list{display:grid;gap:7px;margin-top:11px;max-height:520px;overflow:auto}.history-item{display:flex;align-items:center;gap:9px;padding:10px;border:1px solid #293750;border-radius:7px;background:#152137}.history-item>div{flex:1;min-width:0}.history-item strong,.history-item small{display:block}.history-item strong{font:10px "DM Mono",monospace;color:#dce6f5}.history-item small{font-size:9px;color:#8292a9;margin-top:4px}.history-item button{border:1px solid #34445e;background:#1c2b43;color:#a8baff;border-radius:5px;padding:5px 7px;font-size:9px;cursor:pointer}.history-selectors{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}.history-selectors label{display:grid;gap:6px;font-size:9px;color:#8292a9}.history-selectors select{width:100%;height:34px;padding:0 8px;border:1px solid #34445e;border-radius:6px;background:#152137;color:#dce6f5;font-size:10px}.history-diff-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.history-diff-stats article{padding:12px 10px;border:1px solid #293750;border-radius:7px;background:#152137}.history-diff-stats span,.history-diff-stats strong{display:block}.history-diff-stats span{font-size:9px;color:#8292a9}.history-diff-stats strong{font:600 21px "DM Mono",monospace;margin-top:5px}.diff-added{color:#61cda7}.diff-removed{color:#ee929d}.history-change-list{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:13px}.history-change{min-width:0}.history-change h4{font-size:10px;color:#dce6f5;margin:0 0 7px}.history-change ul{list-style:none;padding:0;margin:0;display:grid;gap:5px;max-height:190px;overflow:auto}.history-change li{padding:7px 8px;border:1px solid #293750;border-radius:5px;background:#152137;color:#b9c7da;font-size:9px;overflow-wrap:anywhere}.history-empty{padding:30px 15px;text-align:center;color:#8292a9;font-size:10px;line-height:1.6}.history-empty strong{display:block;color:#dce6f5;margin-bottom:5px}.history-footnote{margin-top:12px;color:#8292a9;font-size:9px;line-height:1.6}.history-error{padding:12px;border:1px solid #594526;border-radius:7px;background:#332719;color:#e7bd79;font-size:10px;margin-bottom:12px}@media(max-width:850px){.history-grid{grid-template-columns:1fr}.history-list{max-height:250px}}@media(max-width:560px){.history-hero{align-items:flex-start;flex-direction:column}.history-diff-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.history-change-list{grid-template-columns:1fr}.history-selectors{grid-template-columns:1fr}}
`}</style>
    <div className="welcome-row"><div><h2>Architecture Time Machine</h2><p>Capture architecture snapshots and inspect what changed between two points in time.</p></div><button className="route-refresh" onClick={() => void load()} disabled={loading} aria-label="Refresh history"><RefreshCw size={14}/></button></div>
    {error && <div className="history-error">{error}</div>}
    <div className="history-hero"><div className="history-hero-copy"><span className="history-hero-icon"><History size={19}/></span><div><h3>{data?.target.name ?? "Architecture history"}</h3><p>{data?.snapshots.length ?? 0} snapshots stored · latest 50 retained per target</p></div></div><button className="history-capture" onClick={() => void capture()} disabled={capturing}><Save size={14}/>{capturing ? "Capturing…" : "Capture snapshot"}</button></div>
    <div className="history-grid">
      <article className="history-panel"><header><strong>Snapshot timeline</strong><span>Newest first</span></header>
        {loading && !data ? <div className="history-empty">Loading saved snapshots…</div> : data?.snapshots.length ? <div className="history-list">{data.snapshots.map((item,index)=><div className="history-item" key={item.id}><Timer size={14} color="#8299ff"/><div><strong>{formatDate(item.capturedAt)}</strong><small>{item.nodeCount} nodes · {item.edgeCount} edges · {item.checksum.slice(0,8)}</small></div><button onClick={() => {setNewerId(item.id); if(data.snapshots[index+1]) setOlderId(data.snapshots[index+1].id);}}>Compare</button></div>)}</div> : <div className="history-empty"><strong>No snapshots captured yet</strong>Capture the current architecture to start building a timeline.</div>}
      </article>
      <article className="history-panel"><header><strong>Compare snapshots</strong><span>Structural diff</span></header>
        {data && data.snapshots.length >= 2 ? <>
          <div className="history-selectors"><label>Baseline<select value={olderId} onChange={event=>setOlderId(event.target.value)}>{data.snapshots.map(item=><option key={item.id} value={item.id}>{formatDate(item.capturedAt)}</option>)}</select></label><label>Compare with<select value={newerId} onChange={event=>setNewerId(event.target.value)}>{data.snapshots.map(item=><option key={item.id} value={item.id}>{formatDate(item.capturedAt)}</option>)}</select></label></div>
          {diff ? <>
            <div className="history-diff-stats">
              <article><span>Nodes added</span><strong className="diff-added">+{diff.addedNodes.length}</strong></article>
              <article><span>Nodes removed</span><strong className="diff-removed">-{diff.removedNodes.length}</strong></article>
              <article><span>Edges added</span><strong className="diff-added">+{diff.addedEdges.length}</strong></article>
              <article><span>Edges removed</span><strong className="diff-removed">-{diff.removedEdges.length}</strong></article>
            </div>
            <div className="history-change-list">
              <div className="history-change"><h4>Added nodes</h4><ul>{diff.addedNodes.map(node=><li key={node.id}>+ {node.label} <small>({node.kind})</small></li>)}{!diff.addedNodes.length&&<li>No added nodes</li>}</ul></div>
              <div className="history-change"><h4>Removed nodes</h4><ul>{diff.removedNodes.map(node=><li key={node.id}>− {node.label} <small>({node.kind})</small></li>)}{!diff.removedNodes.length&&<li>No removed nodes</li>}</ul></div>
              <div className="history-change"><h4>Added relationships</h4><ul>{diff.addedEdges.map(edge=><li key={edge.id}>+ {edge.source} → {edge.target}</li>)}{!diff.addedEdges.length&&<li>No added relationships</li>}</ul></div>
              <div className="history-change"><h4>Removed relationships</h4><ul>{diff.removedEdges.map(edge=><li key={edge.id}>− {edge.source} → {edge.target}</li>)}{!diff.removedEdges.length&&<li>No removed relationships</li>}</ul></div>
            </div>
            <p className="history-footnote">Baseline: {formatDate(older!.capturedAt)} · Compared with: {formatDate(newer!.capturedAt)}. Changes are matched by graph node IDs and edge endpoints.</p>
          </> : <div className="history-empty">Choose two different snapshots to see their structural differences.</div>}
        </> : <div className="history-empty"><strong>Two snapshots are needed</strong>Capture the architecture again after a code or deployment change to compare versions.</div>}
      </article>
    </div>
    <div className="history-footnote"><ShieldCheck size={12} style={{display:"inline",verticalAlign:"-2px",marginRight:5}}/>Read-only snapshots. No application endpoints are executed or modified. Storage retains the latest 50 snapshots per target.</div>
  </section>;
}
