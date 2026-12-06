import { Topbar } from "@/components/topbar";
import { GraphView } from "@/components/graph-view";

export default function GraphPage() {
  return <><Topbar title="Dependency Graph" /><section className="page-content graph-page"><div className="welcome-row"><div><h2>Module relationships</h2><p>Explore imports and dependencies across your NestJS application.</p></div><span className="count-pill">7 nodes · 8 edges · sample</span></div><div className="graph-toolbar"><div className="graph-legend"><span><i className="legend-root" /> Root module</span><span><i className="legend-module" /> Feature module</span></div><span className="demo-label">DEMO DATA</span></div><GraphView /></section></>;
}
