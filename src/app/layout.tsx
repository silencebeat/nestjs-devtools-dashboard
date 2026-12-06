import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { ConnectionStatus } from "@/components/connection-status";

export const metadata: Metadata = {
  title: "NestLens — NestJS Devtools",
  description: "Self-hosted architecture explorer for NestJS applications."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><div className="app-shell"><Sidebar /><main className="main-content">{children}<ConnectionStatus /></main></div></body></html>;
}
