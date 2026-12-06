import { Topbar } from "@/components/topbar";
import { ApiPerformance } from "@/components/api-performance";

export const dynamic = "force-dynamic";

export default function PerformancePage() {
  return <><Topbar title="Performance" /><ApiPerformance view="performance" /></>;
}
