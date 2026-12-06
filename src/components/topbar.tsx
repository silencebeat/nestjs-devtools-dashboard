import { Bell, Search, Command } from "lucide-react";

export function Topbar({ title, eyebrow = "WORKSPACE" }: { title: string; eyebrow?: string }) {
  return (
    <header className="topbar">
      <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1></div>
      <div className="topbar-actions">
        <button className="search-trigger" type="button"><Search size={15} /><span>Search anything...</span><kbd><Command size={11} /> K</kbd></button>
        <button className="icon-button" aria-label="Notifications" type="button"><Bell size={17} /></button>
        <div className="avatar">CF</div>
      </div>
    </header>
  );
}
