import { useRef, useState } from "react";
import { api } from "@/lib/api/client";
import { getSession, saveSession } from "@/lib/auth-storage";
import { customerSessionStore } from "@/lib/session-store";
import { queryClient } from "@/lib/query-client";
import { useCustomerQuery, refreshCustomerData } from "@/lib/customer-query";
import { updateProfile } from "@/services/auth.service";
import type { Member, ProfileUpdate } from "@/types/auth";

const getProfile = () =>
  api.get<Member>("/members/me").then((response) => response.data);

export function useMemberProfile() {
  const profile = useCustomerQuery("profile", getProfile);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const saving = useRef(false);
  async function saveProfile(payload: ProfileUpdate) {
    if (saving.current || !profile.data) return false;
    saving.current = true;
    setBusy(true);
    setMessage("");
    try {
      const member = await updateProfile(payload);
      const session = await getSession();
      if (session) await saveSession({ ...session, member });
      customerSessionStore.getState().setUser(member);
      const queryKey = [
        "customer-portal",
        member.memberId ?? member.mayaId,
        "profile",
      ];
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, member);
      await refreshCustomerData();
      setMessage("common:saved");
      return true;
    } catch {
      setMessage("common:retry_error");
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return { profile, busy, message, saveProfile };
}
