import { Topbar } from "@/components/topbar";
import { RuntimeHealth } from "@/components/runtime-health";

export const dynamic = "force-dynamic";

export default function HealthPage() {
  return <><Topbar title="Runtime Health" /><RuntimeHealth /></>;
}
