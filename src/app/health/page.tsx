import { Topbar } from "@/components/topbar";
import { ApiPerformance } from "@/components/api-performance";

export const dynamic = "force-dynamic";

export default function HealthPage() {
  return <><Topbar title="API Health & Performance" /><ApiPerformance /></>;
}
