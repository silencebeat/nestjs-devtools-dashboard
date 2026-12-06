import { Topbar } from "@/components/topbar";
import { RoutesExplorer } from "@/components/routes-explorer";

export const dynamic = "force-dynamic";

export default function RoutesPage() {
  return <><Topbar title="Routes Explorer"/><RoutesExplorer/></>;
}
