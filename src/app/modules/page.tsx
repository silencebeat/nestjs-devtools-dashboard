import { Boxes, Search } from "lucide-react";
import { Topbar } from "@/components/topbar";
import { modules } from "@/lib/mock-data";

export default function ModulesPage() {
  return <><Topbar title="Module Explorer" /><section className="page-content"><div className="welcome-row"><div><h2>Application modules</h2><p>Browse modules and inspect their structural metadata.</p></div><span className="count-pill">{modules.length} sample modules</span></div><div className="module-grid">{modules.map((module) => <article className="module-card" key={module.name}><div className="module-card-head"><span className="module-symbol large">M</span><span className={`health ${module.status}`}><i />{module.status === "healthy" ? "Healthy" : "Review"}</span></div><h3>{module.name}</h3><p>{module.description}</p><div className="module-card-stats"><span><strong>{module.providers}</strong> providers</span><span><strong>{module.controllers}</strong> controllers</span><span><strong>{module.imports}</strong> imports</span></div></article>)}</div><div className="empty-hint"><Search size={17} /><span>Module search and live metadata filtering will be enabled when the collector API is connected.</span></div></section></>;
}
