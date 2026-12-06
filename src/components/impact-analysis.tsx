"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, RefreshCw, Search } from "lucide-react";

type Node = {id:string;label:string;kind:string;metadata:Record<string,unknown>};
type Edge = {id:string;source:string;target:string;metadata:Record<string,unknown>};
type Payload = {target:{name:string};graph:{nodes:Node[];edges:Edge[]};fetchedAt:string};

function walk(start:string, edges:Edge[], direction:"incoming"|"outgoing") {
  const adjacency = new Map<string,string[]>();
  for (const edge of edges) {
    const from = direction === "outgoing" ? edge.source : edge.target;
    const to = direction === "outgoing" ? edge.target : edge.source;
    const values = adjacency.get(from) ?? []; values.push(to); adjacency.set(from,values);
  }
  const distance = new Map<string,number>([[start,0]]); const queue=[start];
  while(queue.length) { const current=queue.shift()!; for(const next of adjacency.get(current)??[]) if(!distance.has(next)){distance.set(next,distance.get(current)!+1);queue.push(next);} }
  distance.delete(start); return [...distance.entries()].sort((a,b)=>a[1]-b[1]);
}

export function ImpactAnalysis() {
  const [data,setData]=useState<Payload|null>(null); const [selected,setSelected]=useState(""); const [query,setQuery]=useState(""); const [error,setError]=useState(""); const [loading,setLoading]=useState(true);
  const load=useCallback(async()=>{setLoading(true);setError("");try{const response=await fetch("/api/snapshot",{cache:"no-store"});const body=await response.json() as Payload & {error?:string};if(!response.ok)throw new Error(body.error||"Unable to load dependency snapshot");setData(body);setSelected(current=>body.graph.nodes.some(node=>node.id===current)?current:body.graph.nodes[0]?.id??"");}catch(cause){setError(cause instanceof Error?cause.message:"Unable to analyze impact");}finally{setLoading(false);}},[]);
  useEffect(()=>{void load();},[load]);
  const filtered=useMemo(()=> (data?.graph.nodes??[]).filter(node=>node.label.toLowerCase().includes(query.toLowerCase())||node.kind.toLowerCase().includes(query.toLowerCase())),[data,query]);
  const nodeMap=useMemo(()=>new Map((data?.graph.nodes??[]).map(node=>[node.id,node])),[data]); const selectedNode=nodeMap.get(selected);
  const incoming=useMemo(()=>selected&&data?walk(selected,data.graph.edges,"incoming"):[],[selected,data]); const outgoing=useMemo(()=>selected&&data?walk(selected,data.graph.edges,"outgoing"):[],[selected,data]);
  const renderItems=(items:[string,number][])=>items.map(([id,depth])=>{const node=nodeMap.get(id);return node?<div className="impact-node" key={id}><span className="impact-depth">L{depth}</span><div><strong>{node.label}</strong><small>{node.kind}</small></div><Link href={"/graph?node="+encodeURIComponent(id)}>Graph</Link></div>:null;});
  return <section className="page-content impact-page">
    <div className="welcome-row"><div><h2>Architecture impact analysis</h2><p>Explore nodes connected to a selected component through the serialized dependency graph.</p></div><button className="route-refresh" onClick={()=>void load()} disabled={loading} aria-label="Refresh graph"><RefreshCw size={14}/></button></div>
    {error?<div className="connection-error"><AlertTriangle size={18}/><div><strong>Could not analyze dependencies</strong><p>{error}</p></div></div>:<>
      <div className="impact-selector"><label htmlFor="impact-search"><Search size={15}/>Find a module or provider</label><input id="impact-search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search by name or type…"/><div className="impact-select-list">{filtered.slice(0,100).map(node=><button key={node.id} className={selected===node.id?"selected":""} onClick={()=>setSelected(node.id)}><span>{node.label}</span><small>{node.kind}</small></button>)}{!filtered.length&&<p className="empty-hint">No matching graph nodes.</p>}</div></div>
      {selectedNode&&<><div className="impact-selected"><span>SELECTED COMPONENT</span><strong>{selectedNode.label}</strong><small>{selectedNode.kind} · {data?.target.name}</small></div><div className="impact-columns"><article className="impact-panel"><header><ArrowUpRight size={16}/><div><strong>Incoming relationships</strong><small>{incoming.length} reachable nodes following reverse edge direction</small></div></header>{incoming.length?renderItems(incoming):<p className="impact-empty">No incoming paths found in this snapshot.</p>}</article><article className="impact-panel"><header><ArrowDownRight size={16}/><div><strong>Outgoing relationships</strong><small>{outgoing.length} reachable nodes following edge direction</small></div></header>{outgoing.length?renderItems(outgoing):<p className="impact-empty">No outgoing paths found in this snapshot.</p>}</article></div><div className="health-note"><strong>How to interpret this view</strong><p>Relationships follow the source and target direction serialized by NestJS Devtools. The graph alone may not prove runtime execution or business impact. Validate edge semantics and review connected code before making changes.</p></div></>}
      {loading&&!data&&<div className="empty-hint">Loading dependency graph…</div>}
    </>}
  </section>;
}
