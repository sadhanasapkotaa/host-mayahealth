import { api } from "@/lib/api/client";
import { saveSession } from "@/lib/auth-storage";
import type { Member, Session } from "@/types/auth";

/**
 * LOCAL DEVELOPMENT ONLY. Not wired in by default.
 *
 * Skips the login screen by loading the member the backend's dev auth bypass
 * acts as (DEV_AUTH_MEMBER_ID in apps/api/.env) and saving it as the session,
 * so every screen loads real data from the backend as after a normal login.
 * Requires the backend bypass to be on too.
 *
 * Turn on/off by swapping the lines marked DEV-AUTH-BYPASS in
 * src/app/index.tsx (search the repo for DEV-AUTH-BYPASS).
 */
export async function startDevSession(): Promise<Session | null> {
  if (!__DEV__) return null;
  const { data: member } = await api.get<Member>("/members/me");
  const session: Session = {
    accessToken: "dev-auth-bypass",
    refreshToken: "dev-auth-bypass",
    member,
  };
  await saveSession(session);
  return session;
}
