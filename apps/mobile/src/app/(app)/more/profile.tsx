import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { SectionHeading, Status } from "@/components/ui";
import {
  PortalPage,
  Action,
  Input,
  portalStyles as s,
} from "@/components/portal";
import { LocalizedText as Text } from "@/components/localized-text";
import { useMemberProfile } from "@/hooks/use-member-profile";
import { CampaignAnnouncement } from "@/components/campaign-announcement";
import { OrganizationInvitations } from "@/components/organization-invitations";
export default function ProfileScreen() {
  const { profile, busy, message, saveProfile } = useMemberProfile();
  const [draft, setDraft] = useState<{
    name: string;
    dateOfBirth: string;
    phone: string;
    address: string;
  } | null>(null);
  const fields = draft ?? {
    name: profile.data?.fullName ?? "",
    dateOfBirth: (profile.data?.dateOfBirth ?? profile.data?.dob ?? "").slice(
      0,
      10,
    ),
    phone: profile.data?.phone ?? "",
    address: profile.data?.address ?? "",
  };
  const { name, dateOfBirth, phone, address } = fields;
  function edit(patch: Partial<typeof fields>) {
    setDraft((previous) => ({ ...fields, ...previous, ...patch }));
  }
  const setName = (name: string) => edit({ name });
  const setDateOfBirth = (dateOfBirth: string) => edit({ dateOfBirth });
  const setPhone = (phone: string) => edit({ phone });
  const setAddress = (address: string) => edit({ address });
  async function save() {
    if (!name.trim()) return;
    if (
      await saveProfile({
        fullName: name.trim(),
        dateOfBirth: dateOfBirth.trim() || null,
        phone,
        address,
      })
    )
      setDraft(null);
  }
  return (
    <PortalPage
      title="common:profile"
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/(app)/more")
      }
    >
      {profile.isLoading && <Status label="common:loading" loading />}
      {(message || profile.isError) && (
        <Status
          label={message || "common:retry_error"}
          error={profile.isError || message !== "common:saved"}
        />
      )}
      {profile.isError && (
        <Action
          label="common:refresh"
          variant="secondary"
          onPress={() => void profile.refetch()}
        />
      )}
      <CampaignAnnouncement />
      <OrganizationInvitations />
      <View style={s.card}>
        <SectionHeading>{"common:organizations"}</SectionHeading>
        {profile.data?.organizations?.map(org => <Text key={org.id} style={s.label}>{org.name}</Text>)}
        {profile.data && !profile.data.organizations?.length && <Text style={s.muted}>{"common:org_none"}</Text>}
      </View>
      <View style={s.card}>
        <SectionHeading>{"common:personal_details"}</SectionHeading>
        <Text style={s.muted}>{profile.data?.mayaId}</Text>
        <Input
          label="common:name"
          value={name}
          disabled={busy || !profile.data}
          onChangeText={(value) => {
            setName(value);
          }}
        />
        <Input
          label="common:dob_format"
          value={dateOfBirth}
          disabled={busy || !profile.data}
          onChangeText={(value) => {
            setDateOfBirth(value);
          }}
        />
        {profile.data?.age != null && (
          <Text style={s.label}>
            {"common:age"}: {profile.data.age}
          </Text>
        )}
        <Text style={s.muted}>{"common:age_from_dob"}</Text>
        <Input
          label="common:contact_phone"
          value={phone}
          disabled={busy || !profile.data}
          onChangeText={(value) => {
            setPhone(value);
          }}
        />
        <Input
          label="common:address"
          value={address}
          disabled={busy || !profile.data}
          onChangeText={(value) => {
            setAddress(value);
          }}
        />
      </View>
      <Action
        label={busy ? "common:saving" : "common:save"}
        loading={busy}
        disabled={busy || !profile.data || !draft || !name.trim()}
        onPress={save}
      />
    </PortalPage>
  );
}
