import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { useFocusEffect, router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Action } from "@/components/portal";
import { NavigationHeader } from "@/components/navigation-header";
import { refreshCustomerData, useCustomerQuery } from "@/lib/customer-query";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Screen } from "@mayahealth/theme/components";
import { fontFamilies } from "@mayahealth/theme";
import type { FamilyMember, FamilyInvitation } from "@mayahealth/types/family";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { textStyles, uiStyles } from "@/components/ui";
import { StatusBar } from "expo-status-bar";
import { colors, radius, MaxMobileContentWidth } from "@/constants/theme";
import { api } from "@/lib/api/client";

const invitationText = {
  incoming: "web-family:incoming",
  outgoing: "web-family:outgoing",
  pending: "web-family:pending",
  expired: "web-family:expired",
  declined: "web-family:declined",
  cancelled: "web-family:cancelled",
} as const;
const deliveryText = {
  pending: "web-family:delivery_pending",
  queued: "web-family:delivery_queued",
  failed: "web-family:delivery_failed",
} as const;

export default function FamilyScreen() {
  const tabBarHeight = useTabBarHeight();
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const query = useCustomerQuery("family-connections", async (signal) => {
    const [members, invitations] = await Promise.all([
      api.get<FamilyMember[]>("/members/family", { signal }),
      api.get<FamilyInvitation[]>("/members/family/invitations", { signal }),
    ]);
    return { members: members.data, invitations: invitations.data };
  });
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("");
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);
  async function action(path: string, method = "POST", data: object = {}) {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setMessage("");
    try {
      await api.request({ url: path, method, data });
      if (path === "/members/family/invitations") {
        setPhone("");
        setRelationship("");
      }
      await query.refetch();
      await refreshCustomerData();
    } catch {
      setMessage("web-family:action_error");
      await query.refetch();
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }
  function labelInput(id: string, initial = "") {
    return (
      <View style={styles.field}>
        <Text>{"web-family:private_label"}</Text>
        <TextInput
          accessibilityLabel="web-family:private_label"
          maxLength={80}
          editable={!saving}
          value={labels[id] ?? initial}
          onChangeText={(value) =>
            setLabels((previous) => ({ ...previous, [id]: value }))
          }
          style={styles.input}
        />
      </View>
    );
  }
  return (
    <Screen fullBleed tone="light">
      {focused && <StatusBar style="dark" />}
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
          style={styles.safe}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingBottom: tabBarHeight + 24 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <NavigationHeader
              title="web-family:family_4efb6c"
              onBack={() =>
                router.canGoBack() ? router.back() : router.replace("/(app)/more")
              }
            />
            <Text style={styles.subtitle}>{"web-family:privacy"}</Text>
            {message ? (
              <Text accessibilityLiveRegion="polite" style={styles.message}>
                {message}
              </Text>
            ) : null}
            {query.isPending ? (
              <Text>{"web-family:loading_family_members_c4d0b1"}</Text>
            ) : query.isError ? (
              <Action
                label="web-family:retry"
                onPress={() => void query.refetch()}
              />
            ) : (
              <>
                {!query.data?.members.length && (
                  <Text>{"web-family:empty_connections"}</Text>
                )}
                {query.data?.members.map((member) => (
                  <View key={member._id} style={styles.card}>
                    <Text style={styles.heading}>{member.fullName}</Text>
                    {labelInput(member._id, member.relationship)}
                    <Action
                      disabled={saving}
                      label="web-family:save_label"
                      onPress={() =>
                        void action(
                          `/members/family/connections/${member._id}`,
                          "PATCH",
                          {
                            relationship:
                              labels[member._id] ?? member.relationship,
                          },
                        )
                      }
                    />
                    <Action
                      disabled={saving}
                      variant="secondary"
                      label="web-family:unlink"
                      onPress={() =>
                        void action(
                          `/members/family/connections/${member._id}`,
                          "DELETE",
                        )
                      }
                    />
                  </View>
                ))}
                <Text style={styles.heading}>{"web-family:invitations"}</Text>
                {!query.data?.invitations.length && (
                  <Text>{"web-family:empty_invitations"}</Text>
                )}
                {query.data?.invitations.map((invite) => (
                  <View key={invite._id} style={styles.card}>
                    <Text style={styles.heading}>
                      {invite.fullName ?? invite.maskedPhone}
                    </Text>
                    <Text>{invitationText[invite.direction]}</Text>
                    <Text>{invitationText[invite.status]}</Text>
                    {invite.direction === "outgoing" &&
                      invite.status === "pending" && (
                        <Text>
                          {deliveryText[invite.delivery ?? "pending"]}
                        </Text>
                      )}
                    {invite.status === "pending" &&
                      (invite.direction === "incoming" ? (
                        <>
                          {labelInput(invite._id)}
                          <Action
                            disabled={saving}
                            label="web-family:accept"
                            onPress={() =>
                              void action(
                                `/members/family/invitations/${invite._id}/accept`,
                                "POST",
                                { relationship: labels[invite._id] ?? "" },
                              )
                            }
                          />
                          <Action
                            disabled={saving}
                            variant="secondary"
                            label="web-family:decline"
                            onPress={() =>
                              void action(
                                `/members/family/invitations/${invite._id}/decline`,
                              )
                            }
                          />
                        </>
                      ) : (
                        <>
                          <Action
                            disabled={saving}
                            label="web-family:resend"
                            onPress={() =>
                              void action(
                                `/members/family/invitations/${invite._id}/resend`,
                              )
                            }
                          />
                          <Action
                            disabled={saving}
                            variant="secondary"
                            label="web-family:cancel"
                            onPress={() =>
                              void action(
                                `/members/family/invitations/${invite._id}/cancel`,
                              )
                            }
                          />
                        </>
                      ))}
                  </View>
                ))}
              </>
            )}
            <View style={styles.card}>
              <Text style={styles.heading}>{"web-family:invite"}</Text>
              <Text>{"common:phone"}</Text>
              <TextInput
                accessibilityLabel="common:phone"
                value={phone}
                keyboardType="phone-pad"
                editable={!saving}
                onChangeText={setPhone}
                style={styles.input}
              />
              <Text>{"web-family:private_label"}</Text>
              <TextInput
                accessibilityLabel="web-family:private_label"
                value={relationship}
                maxLength={80}
                editable={!saving}
                onChangeText={setRelationship}
                style={styles.input}
              />
              <Action
                loading={saving}
                disabled={saving || !phone.trim()}
                label="web-family:send_invitation"
                onPress={() =>
                  void action("/members/family/invitations", "POST", {
                    phone,
                    relationship,
                  })
                }
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: 20,
    gap: 20,
    width: "100%",
    maxWidth: MaxMobileContentWidth,
    alignSelf: "center",
  },
  title: textStyles.title,
  subtitle: textStyles.supporting,
  message: { ...textStyles.body, ...uiStyles.notice },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 20,
    gap: 12,
  },
  heading: {
    color: colors.primary,
    fontSize: 20,
    fontFamily: fontFamilies.latin.semiBold,
  },
  field: { gap: 8 },
  input: uiStyles.input,
});
