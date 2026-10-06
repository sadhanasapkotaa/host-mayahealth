import type { Member, Session } from "@/types/auth";
import type { AsyncKeyValueStorage } from "@mayahealth/store";

const ACCESS_TOKEN_KEY = "maya_access_token";
const REFRESH_TOKEN_KEY = "maya_refresh_token";
const MEMBER_KEY = "maya_member";

const storage: AsyncKeyValueStorage = {
  async getItem(key) {
    return localStorage.getItem(key);
  },
  async setItem(key, value) {
    localStorage.setItem(key, value);
  },
  async removeItem(key) {
    localStorage.removeItem(key);
  },
};

export async function saveSession(session: Session) {
  await storage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  await storage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  await storage.setItem(MEMBER_KEY, JSON.stringify(session.member));
}

export async function getSession(): Promise<Session | null> {
  const [accessToken, refreshToken, memberJson] = await Promise.all([
    storage.getItem(ACCESS_TOKEN_KEY),
    storage.getItem(REFRESH_TOKEN_KEY),
    storage.getItem(MEMBER_KEY),
  ]);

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
  await Promise.all([
    storage.removeItem(ACCESS_TOKEN_KEY),
    storage.removeItem(REFRESH_TOKEN_KEY),
    storage.removeItem(MEMBER_KEY),
  ]);
}
