import { Topbar } from "@/components/topbar";
import { ArchitectureReport } from "@/components/architecture-report";

export const dynamic = "force-dynamic";

export default function ArchitectureReportPage() {
  return <><Topbar title="Architecture Report" /><ArchitectureReport /></>;
}
