import { GitBranch, Search } from "lucide-react";
import { Topbar } from "@/components/topbar";

const providers = [
  { name: "ConfigService", module: "ConfigModule", scope: "Global", consumers: 12 },
  { name: "DataSource", module: "TypeOrmCoreModule", scope: "Singleton", consumers: 8 },
  { name: "JwtService", module: "JwtModule", scope: "Singleton", consumers: 4 },
  { name: "UsersService", module: "UsersModule", scope: "Singleton", consumers: 3 },
  { name: "PaymentsService", module: "PaymentsModule", scope: "Singleton", consumers: 2 }
];

export default function ProvidersPage() {
  return <><Topbar title="Providers" /><section className="page-content"><div className="welcome-row"><div><h2>Provider registry</h2><p>Understand provider ownership and injection relationships.</p></div><span className="count-pill">Sample registry</span></div><div className="module-table"><div className="provider-table-header"><span>PROVIDER</span><span>DECLARED IN</span><span>SCOPE</span><span>CONSUMERS</span></div>{providers.map((provider) => <div className="provider-row" key={provider.name}><span className="module-name"><span className="provider-symbol"><GitBranch size={14} /></span><strong>{provider.name}</strong></span><span>{provider.module}</span><span>{provider.scope}</span><span>{provider.consumers}</span></div>)}</div><div className="empty-hint"><Search size={17} /><span>Live provider metadata will be populated from the NestJS serialized graph.</span></div></section></>;
}
