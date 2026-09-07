import * as SecureStore from "expo-secure-store";
import type { Member, Session } from "@/types/auth";

const ACCESS_TOKEN_KEY = "maya_access_token";
const REFRESH_TOKEN_KEY = "maya_refresh_token";
const MEMBER_KEY = "maya_member";

export async function saveSession(session: Session) {
  await SecureStore.setItemAsync(
    ACCESS_TOKEN_KEY,
    session.accessToken,
  );

  await SecureStore.setItemAsync(
    REFRESH_TOKEN_KEY,
    session.refreshToken,
  );

  await SecureStore.setItemAsync(
    MEMBER_KEY,
    JSON.stringify(session.member),
  );
}

export async function getSession(): Promise<Session | null> {
  const [accessToken, refreshToken, memberJson] =
    await Promise.all([
      SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
      SecureStore.getItemAsync(MEMBER_KEY),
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
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(MEMBER_KEY),
  ]);
}