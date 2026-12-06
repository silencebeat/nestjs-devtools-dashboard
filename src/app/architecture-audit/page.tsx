import { Topbar } from "@/components/topbar";
import { ArchitectureAudit } from "@/components/architecture-audit";

export const dynamic = "force-dynamic";

export default function ArchitectureAuditPage() {
  return <><Topbar title="Architecture Audit"/><ArchitectureAudit/></>;
}
