import Link from "next/link";
import { ArrowDownRight, ArrowRight, Boxes, CircleAlert, GitBranch, Network, RefreshCw, ShieldCheck, Zap } from "lucide-react";
import { Topbar } from "@/components/topbar";
import { modules } from "@/lib/mock-data";

export default function DashboardPage() {
  const warningCount = modules.filter((item) => item.status === "warning").length;
  return <>
    <Topbar title="Overview" />
    <section className="page-content">
      <div className="welcome-row"><div><h2>Application architecture</h2><p>Understand how your NestJS application is connected.</p></div><div className="snapshot-pill"><span className="status-dot" /> Demo snapshot <span className="snapshot-time">· Just now</span></div></div>
      <div className="metric-grid">
        <article className="metric-card"><div className="metric-head"><span>Total modules</span><Boxes size={17} /></div><strong>28</strong><small><span className="metric-positive"><ArrowDownRight size={13} /> 4</span> from last snapshot</small></article>
        <article className="metric-card"><div className="metric-head"><span>Providers</span><GitBranch size={17} /></div><strong>146</strong><small>Across all modules</small></article>
        <article className="metric-card"><div className="metric-head"><span>Dependencies</span><Network size={17} /></div><strong>312</strong><small>Module and provider links</small></article>
        <article className="metric-card"><div className="metric-head"><span>Architecture alerts</span><CircleAlert size={17} /></div><strong>{warningCount}</strong><small>{warningCount ? "Needs review" : "No issues detected"}</small></article>
      </div>
      <div className="section-heading"><div><h3>Dependency overview</h3><p>High-level relationships between application modules</p></div><Link href="/graph" className="text-link">Explore graph <ArrowRight size={15} /></Link></div>
      <div className="graph-preview"><div className="graph-preview-top"><div><span className="live-dot" /> MODULE RELATIONSHIPS</div><span className="demo-label">SAMPLE DATA</span></div><div className="mini-graph"><div className="mini-root">AppModule</div><div className="mini-branches"><span>AuthModule</span><span>UsersModule</span><span>JobsModule</span><span>PaymentsModule</span></div><div className="mini-children"><span>WorkersModule</span><span>NotificationsModule</span></div></div><div className="graph-preview-footer"><span>Showing 7 of 28 modules</span><Link href="/graph">Open full graph <ArrowRight size={14} /></Link></div></div>
      <div className="section-heading modules-heading"><div><h3>Modules</h3><p>Recently discovered application modules</p></div><Link href="/modules" className="text-link">View all <ArrowRight size={15} /></Link></div>
      <div className="module-table"><div className="table-header"><span>MODULE</span><span>PROVIDERS</span><span>CONTROLLERS</span><span>IMPORTS</span><span>STATUS</span></div>{modules.slice(0, 5).map((module) => <Link href="/modules" className="table-row" key={module.name}><span className="module-name"><span className="module-symbol">M</span><strong>{module.name}</strong></span><span>{module.providers}</span><span>{module.controllers}</span><span>{module.imports}</span><span className={`health ${module.status}`}><i />{module.status === "healthy" ? "Healthy" : "Review"}</span></Link>)}</div>
      <div className="notice"><ShieldCheck size={18} /><div><strong>Local-first by design</strong><p>Your application metadata can stay inside your own infrastructure. Connect a NestJS collector to replace this sample dataset.</p></div><Link href="/settings">Configure <ArrowRight size={14} /></Link></div>
    </section>
  </>;
}
