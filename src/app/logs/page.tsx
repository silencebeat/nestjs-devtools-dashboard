import { Topbar } from "@/components/topbar";
import { LogsExplorer } from "@/components/logs-explorer";

export const dynamic = "force-dynamic";

export default function LogsPage() {
  return <><Topbar title="Logs Explorer" /><LogsExplorer /></>;
}
