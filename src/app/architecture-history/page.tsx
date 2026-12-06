import { Topbar } from "@/components/topbar";
import { ArchitectureHistory } from "@/components/architecture-history";

export const dynamic = "force-dynamic";

export default function ArchitectureHistoryPage() {
  return <><Topbar title="Architecture Time Machine" /><ArchitectureHistory /></>;
}
