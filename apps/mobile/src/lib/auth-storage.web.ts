import type { Member, Session } from "@/types/auth";

const ACCESS_TOKEN_KEY = "maya_access_token";
const REFRESH_TOKEN_KEY = "maya_refresh_token";
const MEMBER_KEY = "maya_member";

export async function saveSession(session: Session) {
  localStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  localStorage.setItem(MEMBER_KEY, JSON.stringify(session.member));
}

export async function getSession(): Promise<Session | null> {
  const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  const memberJson = localStorage.getItem(MEMBER_KEY);

  if (!accessToken || !refreshToken || !memberJson) {
    return null;
  }

  try {
    const member = JSON.parse(memberJson) as Member;

    return {
      accessToken,
      refreshToken,
      member,
    };
  } catch {
    return null;
  }
}

export async function clearSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(MEMBER_KEY);
}