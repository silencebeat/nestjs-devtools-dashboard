export type ModuleItem = {
  name: string;
  description: string;
  providers: number;
  controllers: number;
  imports: number;
  status: "healthy" | "warning";
};

export const modules: ModuleItem[] = [
  { name: "AppModule", description: "Root application module", providers: 2, controllers: 1, imports: 28, status: "healthy" },
  { name: "AuthModule", description: "Authentication and authorization", providers: 8, controllers: 2, imports: 3, status: "healthy" },
  { name: "UsersModule", description: "User profiles and account management", providers: 6, controllers: 2, imports: 2, status: "healthy" },
  { name: "JobsModule", description: "Job lifecycle and discovery", providers: 11, controllers: 3, imports: 5, status: "healthy" },
  { name: "PaymentsModule", description: "Payment orchestration", providers: 7, controllers: 2, imports: 4, status: "warning" },
  { name: "WorkersModule", description: "Worker onboarding and operations", providers: 9, controllers: 2, imports: 3, status: "healthy" },
  { name: "NotificationsModule", description: "Email and push notifications", providers: 5, controllers: 1, imports: 2, status: "healthy" },
  { name: "AiModule", description: "AI-assisted platform features", providers: 4, controllers: 1, imports: 3, status: "healthy" }
];

export const graphNodes = [
  { id: "app", position: { x: 390, y: 20 }, data: { label: "AppModule", kind: "root", meta: "28 imports" }, type: "module" },
  { id: "auth", position: { x: 80, y: 190 }, data: { label: "AuthModule", kind: "module", meta: "8 providers" }, type: "module" },
  { id: "users", position: { x: 330, y: 190 }, data: { label: "UsersModule", kind: "module", meta: "6 providers" }, type: "module" },
  { id: "jobs", position: { x: 590, y: 190 }, data: { label: "JobsModule", kind: "module", meta: "11 providers" }, type: "module" },
  { id: "payments", position: { x: 830, y: 190 }, data: { label: "PaymentsModule", kind: "module", meta: "7 providers" }, type: "module" },
  { id: "workers", position: { x: 220, y: 390 }, data: { label: "WorkersModule", kind: "module", meta: "9 providers" }, type: "module" },
  { id: "notify", position: { x: 590, y: 390 }, data: { label: "NotificationsModule", kind: "module", meta: "5 providers" }, type: "module" }
];

export const graphEdges = [
  { id: "e1", source: "app", target: "auth" },
  { id: "e2", source: "app", target: "users" },
  { id: "e3", source: "app", target: "jobs" },
  { id: "e4", source: "app", target: "payments" },
  { id: "e5", source: "auth", target: "users" },
  { id: "e6", source: "jobs", target: "workers" },
  { id: "e7", source: "jobs", target: "notify" },
  { id: "e8", source: "payments", target: "notify" }
];
