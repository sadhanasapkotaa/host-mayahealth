import type { ReactNode } from "react";
import AdminDashboard from "./dashboard";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminDashboard>{children}</AdminDashboard>;
}
