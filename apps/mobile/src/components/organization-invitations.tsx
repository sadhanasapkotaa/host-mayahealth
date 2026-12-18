import { useState } from "react";
import { View } from "react-native";
import type { OrganizationInvitation } from "@mayahealth/types/customer";
import { LocalizedText as Text } from "@/components/localized-text";
import { Action, portalStyles as s } from "@/components/portal";
import { api } from "@/lib/api/client";
import { refreshCustomerData, useCustomerQuery } from "@/lib/customer-query";

const getInvitations = (signal?: AbortSignal) => api
  .get<OrganizationInvitation[]>("/organizations/invitations/mine", { signal })
  .then(({ data }) => data);

export function OrganizationInvitations() {
  const invitations = useCustomerQuery("organization-invitations", getInvitations);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function accept(id: string) {
    setBusy(true);
    setFailed(false);
    try {
      await api.post(`/organizations/invitations/${id}/accept`);
      await refreshCustomerData();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (!invitations.data?.length && !invitations.isError && !failed) return null;
  return <View style={s.card}>
    <Text accessibilityRole="header" style={s.label}>{"common:org_invitations"}</Text>
    {invitations.data?.map(({ id, organization }) => <View key={id}>
      <Text>{organization.name}</Text>
      <Action label="common:org_invitation_accept" disabled={busy} onPress={() => void accept(id)} />
    </View>)}
    {(invitations.isError || failed) && <Text accessibilityRole="alert" style={s.error}>{"common:retry_error"}</Text>}
  </View>;
}
