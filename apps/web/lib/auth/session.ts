import type { Member, Session } from "@/types";
import { tokenStore } from "@/lib/api/client";

export function saveSession(session: Session) {
  tokenStore.set(session.accessToken, session.refreshToken);

  sessionStorage.setItem(
    "maya_member",
    JSON.stringify(session.member),
  );
}

export function getMember(): Member | null {
  if (typeof window === "undefined") return null;

  const raw = sessionStorage.getItem("maya_member");

  return raw ? JSON.parse(raw) : null;
}

export function updateStoredMember(member: Member) {
  sessionStorage.setItem(
    "maya_member",
    JSON.stringify(member),
  );
}