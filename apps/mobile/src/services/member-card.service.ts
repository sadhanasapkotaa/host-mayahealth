import { api } from "@/lib/api/client";

export type MemberCardLink = { url: string; expiresAt: string };

// A short-lived, signed link to the member's health card page. The QR code
// encodes this URL, so scanning it opens the card in a web browser.
export async function createMemberCardLink() {
  const response = await api.post<MemberCardLink>("/members/me/card-link");
  return response.data;
}
