import { Topbar } from "@/components/topbar";
import { ImpactAnalysis } from "@/components/impact-analysis";

export const dynamic = "force-dynamic";

export default function ImpactPage() {
  return <><Topbar title="Impact Analysis" /><ImpactAnalysis /></>;
}
