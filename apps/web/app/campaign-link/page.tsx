import { ClaimCampaign } from "./claim";

export default async function CampaignLinkPage({
  searchParams,
}: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <ClaimCampaign token={typeof token === "string" ? token : ""} />;
}
