import { getSession } from "@/lib/auth-storage";
import { customerSessionStore } from "@/lib/session-store";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";

export default function Index() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    getSession().then((session) => {
      customerSessionStore.getState().setUser(session?.member ?? null);
      setAuthenticated(Boolean(session));
      setReady(true);
    });
  }, []);

  if (!ready) return null;
  return <Redirect href={authenticated ? "/(app)" : "/(auth)/login"} />;
}
