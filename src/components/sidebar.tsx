"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Boxes, CircleHelp, GitBranch, LayoutDashboard, Network, Settings2, Route, ScanSearch, Workflow, Sparkles, History, FileBarChart, HeartPulse, Gauge, ScrollText } from "lucide-react";
import { TargetPicker } from "@/components/target-picker";

const navigation = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Module Explorer", href: "/modules", icon: Boxes },
  { label: "Dependency Graph", href: "/graph", icon: Network },
  { label: "Providers", href: "/providers", icon: GitBranch },
  { label: "Routes Explorer", href: "/routes", icon: Route },
  { label: "Architecture Audit", href: "/architecture-audit", icon: ScanSearch },
  { label: "Architecture Intelligence", href: "/architecture-intelligence", icon: Sparkles },
  { label: "Time Machine", href: "/architecture-history", icon: History },
  { label: "Architecture Report", href: "/architecture-report", icon: FileBarChart },
  { label: "Impact Analysis", href: "/impact-analysis", icon: Workflow },
  { label: "Logs Explorer", href: "/logs", icon: ScrollText }
];

export function Sidebar() {
  const pathname = usePathname();
  const monitoringActive = pathname.startsWith("/health") || pathname.startsWith("/performance");
  return (
    <aside className="sidebar">
      <Link href="/" className="brand"><span className="brand-mark"><Activity size={19} /></span><span><strong>NestLens</strong><small>DEVTOOLS COMMUNITY</small></span></Link>
      <div className="workspace-label">WORKSPACE</div>
      <TargetPicker />
      <div className="nav-label">DEVELOPMENT</div>
      <nav className="nav-list">
        {navigation.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href));
          return <Link key={href} href={href} className={`nav-link ${active ? "active" : ""}`}><Icon size={17} /><span>{label}</span></Link>;
        })}
        <details className="nav-submenu" open={monitoringActive}>
          <summary className={`nav-link nav-submenu-trigger ${monitoringActive ? "active" : ""}`}><HeartPulse size={17}/><span>API Monitoring</span></summary>
          <div className="nav-submenu-items">
            <Link href="/health" className={`nav-link nav-sublink ${pathname.startsWith("/health") ? "active" : ""}`}><HeartPulse size={15}/><span>API Health</span></Link>
            <Link href="/performance" className={`nav-link nav-sublink ${pathname.startsWith("/performance") ? "active" : ""}`}><Gauge size={15}/><span>Performance</span></Link>
          </div>
        </details>
      </nav>
      <div className="sidebar-bottom">
        <Link href="/settings" className="nav-link"><Settings2 size={17} />Settings</Link>
        <a className="nav-link muted-link" href="https://docs.nestjs.com/devtools/overview" target="_blank" rel="noreferrer"><CircleHelp size={17}/>Documentation</a>
      </div>
      <div className="sidebar-version">NestLens <span>v0.1.0</span></div>
    </aside>
  );
}
