/** Retired profile creation payload, retained for compatibility with legacy clients. */
export interface CreateFamilyMember {
  fullName: string;
  relationship: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
}
/** _id identifies the connection, never the other user's account. */
export interface FamilyMember {
  _id: string;
  fullName: string;
  relationship: string;
}
export interface InviteFamily {
  phone: string;
  relationship?: string;
}
export interface FamilyInvitation {
  _id: string;
  direction: "incoming" | "outgoing";
  fullName?: string;
  maskedPhone?: string;
  relationship?: string;
  status: "pending" | "expired" | "declined" | "cancelled";
  expiresAt: string;
  delivery?: "pending" | "queued" | "failed";
  resendAfter?: string;
}
