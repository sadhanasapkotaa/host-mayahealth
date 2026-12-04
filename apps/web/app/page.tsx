import { HomePage } from "@/components/marketing/home-page";
import { home } from "@/components/marketing/content";
import { marketingMetadata } from "@/components/marketing/page-meta";

export const metadata = marketingMetadata(home);

export default function Page() {
  return <HomePage />;
}
