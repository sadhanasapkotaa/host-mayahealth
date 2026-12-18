import { notFound } from "next/navigation";
import { adminRoute } from "../admin-routes";

export default async function AdminPage({ params }: { params: Promise<{ section?: string[] }> }) {
  if (!adminRoute((await params).section ?? [])) notFound();
  return null;
}
