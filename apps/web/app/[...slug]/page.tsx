import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pages, pageByPath } from "@/components/marketing/content";
import { MarketingPageView } from "@/components/marketing/marketing-page";
import { editorialPreview, needsLegalReview } from "@/components/marketing/publication";
import { marketingMetadata } from "@/components/marketing/page-meta";

export const dynamicParams = false;
export function generateStaticParams() {
  return pages.filter(page => page.path !== "/").map(page => ({ slug: page.path.slice(1).split("/") }));
}
export async function generateMetadata({ params }: PageProps<"/[...slug]">): Promise<Metadata> {
  const { slug } = await params;
  const path = "/" + slug.join("/");
  const page = pageByPath.get(path);
  if (!page || needsLegalReview(path) && !editorialPreview) return {};
  return marketingMetadata(page);
}
export default async function Page({ params }: PageProps<"/[...slug]">) {
  const { slug } = await params;
  const page = pageByPath.get("/" + slug.join("/"));
  if (!page) notFound();
  return <MarketingPageView page={page}/>;
}
