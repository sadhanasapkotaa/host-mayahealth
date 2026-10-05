import { VitalsPanel } from "@/components/vitals-panel";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

type Member = {
  _id: string;
  mayaId: string;
  fullName: string;
  phone_number: string;
  bloodGroup?: string;
  allergies?: string[];
};

type Medication = {
  _id: string;
  memberId: string;
  name: string;
  dosage?: string;
  form?: string;
  frequency?: string;
  instructions?: string;
  prescriber?: string;
  status?: string;
};

export default function LookupScreen() {
  const router = useRouter();

  const [phone, setPhone] = useState("");
  const [member, setMember] = useState<Member | null>(null);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [blocked, setBlocked] = useState(false);

  const digits = phone.replace(/\D/g, "");

  const resetResult = () => {
    setSearched(false);
    setMember(null);
    setMedications([]);
    setMessage("");
    setBlocked(false);
  };

  const search = async () => {
    if (digits.length < 7) {
      setMessage(
        "pharmacist-lookup:enter_a_valid_phone_number_to_search_12d727",
      );
      setBlocked(false);
      return;
    }

    setBusy(true);
    setMessage("");
    setBlocked(false);
    setMember(null);
    setMedications([]);

    try {
      const response = await apiClient.request<{
        member: Member | null;
      }>(`/members/lookup?phone=${encodeURIComponent(digits)}`);

      if (response.member) {
        setMember(response.member);

        try {
          const medsResponse = await apiClient.request<{
            medications: Medication[];
          }>(`/staff-auth/member/${response.member._id}/medications`);

          setMedications(medsResponse.medications ?? []);
        } catch (medsError) {
          console.error("[v0] Failed to load medications:", medsError);
          setMedications([]);
        }
      }
    } catch (error) {
      console.error("[v0] Member lookup failed:", error);
      setMessage(
        "pharmacist-lookup:could_not_search_right_now_try_again_cf8b07",
      );
    } finally {
      setBusy(false);
      setSearched(true);
    }
  };

  const continueMedication = (medication: Medication) => {
    if (!member) return;

    router.push({
      pathname: "/purchase",
      params: {
        customerType: "existing",
        memberId: member._id,
        continueMedicationId: medication._id,
      },
    });
  };

  const continueToServiceSelection = () => {
    if (!member) return;
    router.push({
      pathname: "/(app)/service-select",
      params: {
        memberId: member._id,
        customerName: member.fullName,
        phone: member.phone_number,
      },
    });
  };

  const addNewMedication = () => {
    if (!member) return;
    router.push({
      pathname: "/purchase",
      params: {
        customerType: "existing",
        memberId: member._id,
        customerName: member.fullName,
      },
    });
  };

  const enrollNewCustomer = async () => {
    if (digits.length < 7) {
      setMessage(
        "pharmacist-lookup:enter_a_valid_phone_number_to_search_12d727",
      );
      setBlocked(false);
      return;
    }

    if (member) {
      setMessage(
        uiMessage(
          "pharmacist-lookup:value_is_already_an_active_member_on_this_number_use_record_medic_690b52",
          { v0: member.fullName },
        ),
      );
      setBlocked(true);
      return;
    }

    if (!searched) {
      setBusy(true);
      setMessage("");
      setBlocked(false);

      try {
        const response = await apiClient.request<{
          member: Member | null;
        }>(`/members/lookup?phone=${encodeURIComponent(digits)}`);

        setSearched(true);

        if (response.member) {
          setMember(response.member);
          setMessage(
            uiMessage(
              "pharmacist-lookup:value_is_already_an_active_member_on_this_number_use_record_medic_690b52",
              { v0: response.member.fullName },
            ),
          );
          setBlocked(true);

          try {
            const medsResponse = await apiClient.request<{
              medications: Medication[];
            }>(`/staff-auth/member/${response.member._id}/medications`);

            setMedications(medsResponse.medications ?? []);
          } catch (medsError) {
            console.error("[v0] Failed to load medications:", medsError);
            setMedications([]);
          }

          return;
        }
      } catch (error) {
        console.error("[v0] Member lookup failed:", error);
        setMessage(
          "pharmacist-lookup:could_not_verify_this_number_right_now_try_again_941a2b",
        );
        return;
      } finally {
        setBusy(false);
      }
    }

    router.push({
      pathname: "/consent",
      params: { phone },
    });
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />

          <Text style={styles.kicker}>
            {"pharmacist-lookup:customer_lookup_0158c4"}
          </Text>

          <Text style={styles.title}>
            {uiMessage(
              "pharmacist-lookup:find_a_returningvaluecustomer_6bea59",
              { v0: `\n` },
            )}
          </Text>

          <Text style={[styles.body, styles.pageCopy]}>
            {uiMessage(
              "pharmacist-lookup:search_by_phone_number_if_they_are_alreadyvalue_enrolled_record_t_5d4686",
              { v0: `\n`, v1: `\n` },
            )}
          </Text>

          <View style={styles.card}>
            <Field
              label="pharmacist-lookup:customer_phone_number_e898bb"
              value={phone}
              onChangeText={(value) => {
                setPhone(value);
                resetResult();
              }}
              placeholder="+977 9800000000"
              keyboardType="phone-pad"
              onLightSurface
              leadingIcon="magnify"
            />

            <PrimaryButton
              label={
                busy
                  ? "common:searching"
                  : "pharmacist-lookup:search_customer_da5949"
              }
              onPress={search}
              disabled={busy}
            />
          </View>

          {message ? (
            <Notice tone={blocked ? "neutral" : "error"}>{message}</Notice>
          ) : null}

          {member ? (
            <>
              <View style={styles.result}>
                <View style={styles.memberCopy}>
                  <Text style={styles.name}>{member.fullName}</Text>
                  <Text style={styles.phone}>{member.phone_number}</Text>
                </View>

                <View style={styles.chipRow}>
                  <View style={styles.chip}>
                    <Text style={styles.chipText}>
                      {uiMessage("pharmacist-lookup:maya_id_value_1848f8", {
                        v0: member.mayaId,
                      })}
                    </Text>
                  </View>

                  <View style={styles.chipStrong}>
                    <Text style={styles.chipStrongText}>
                      {"pharmacist-lookup:mayahealth_member_57f6ad"}
                    </Text>
                  </View>
                </View>

                <View style={styles.consentRow}>
                  <MaterialCommunityIcons
                    name="shield-check-outline"
                    size={24}
                    color={palette.text}
                  />

                  <Text style={styles.consentText}>
                    {
                      "pharmacist-lookup:consent_is_active_you_can_add_this_visit_s_medication_97b9af"
                    }
                  </Text>
                </View>

                <VitalsPanel key={member._id} memberId={member._id} />
                <PrimaryButton
                  label="pharmacist-lookup:choose_service_7d15bd"
                  onPress={continueToServiceSelection}
                />
              </View>

              {medications.length > 0 ? (
                <View style={styles.medList}>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionLabel}>
                      <MaterialCommunityIcons
                        name="pill"
                        size={25}
                        color={palette.accent}
                      />

                      <Text style={styles.sectionTitle}>
                        {"pharmacist-lookup:recorded_medicines_6a27e0"}
                      </Text>
                    </View>

                    <Text style={styles.medCount}>
                      {medications.length === 1
                        ? "pharmacist-lookup:one_medication"
                        : uiMessage(
                            "pharmacist-lookup:value_medications_cc11db",
                            { v0: medications.length },
                          )}
                    </Text>
                  </View>

                  <View style={styles.medSurface}>
                    {medications.map((medication, index) => (
                      <Pressable
                        key={medication._id}
                        accessibilityRole="button"
                        onPress={() => continueMedication(medication)}
                        style={({ pressed }) => [
                          styles.medRow,
                          index > 0 && styles.medDivider,
                          pressed && styles.medPressed,
                        ]}
                      >
                        <View style={styles.medInfo}>
                          <Text style={styles.medName}>{medication.name}</Text>
                          {medication.dosage ||
                          medication.form ||
                          medication.frequency ? (
                            <Text style={styles.medMeta}>
                              {[
                                medication.dosage,
                                medication.form,
                                medication.frequency,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.medAction}>
                          <Text style={styles.medActionText}>
                            {"pharmacist-lookup:continue_2e0262"}
                          </Text>
                          <MaterialCommunityIcons
                            name="chevron-right"
                            size={20}
                            color={palette.text}
                          />
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : (
                <Notice tone="neutral">
                  {
                    "pharmacist-lookup:no_active_medication_on_file_for_this_customer_10199b"
                  }
                </Notice>
              )}

              <SecondaryButton
                label="pharmacist-lookup:record_medicines_a6cd97"
                onPress={addNewMedication}
              />
            </>
          ) : null}

          {searched && !member && !busy ? (
            <Notice tone="neutral">
              {
                "pharmacist-lookup:no_enrolled_customer_found_for_this_number_enroll_them_below_c1cd47"
              }
            </Notice>
          ) : null}

          {!member && !blocked ? (
            <View style={styles.enrollCard}>
              <MaterialCommunityIcons
                name="account-plus-outline"
                size={50}
                color={palette.accent}
              />

              <Text style={styles.enrollTitle}>
                {"pharmacist-lookup:new_customer_153e80"}
              </Text>

              <Text style={styles.enrollBody}>
                {uiMessage(
                  "pharmacist-lookup:if_the_customer_is_not_registered_yet_value_you_can_enroll_them_i_b708b2",
                  { v0: `\n` },
                )}
              </Text>

              <PrimaryButton
                label="pharmacist-lookup:enroll_new_customer_3139c8"
                onPress={enrollNewCustomer}
              />
            </View>
          ) : null}

          <View style={styles.privacyCard}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={28}
              color={palette.header}
            />

            <View style={styles.privacyCopy}>
              <Text style={styles.privacyTitle}>
                {"pharmacist-lookup:your_privacy_matters_e0806b"}
              </Text>

              <Text style={styles.privacyBody}>
                {uiMessage(
                  "pharmacist-lookup:we_only_use_this_information_to_help_youvalue_serve_the_customer__42415f",
                  { v0: `\n` },
                )}
              </Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  content: {
    paddingBottom: 30,
    gap: 15,
  },

  kicker: {
    color: palette.textOnNavy,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 4,

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  body: {
    color: palette.textOnNavy,
    fontSize: 16,
    lineHeight: 24,

    fontFamily: fontFamilies.latin.regular,
  },
  pageCopy: { color: palette.textOnNavy, opacity: 0.82 },

  card: {
    gap: 16,
    borderRadius: radius.xl,
    padding: 22,
    marginTop: -12,
    backgroundColor: palette.surface,
    shadowColor: palette.header,
    shadowOpacity: 0.09,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },

  enrollCard: {
    gap: 12,
    padding: 26,
    borderRadius: radius.card,
    backgroundColor: palette.background,
    borderWidth: 1,
    borderColor: palette.border,
  },

  enrollTitle: {
    color: palette.text,
    fontSize: 26,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },
  enrollBody: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fontFamilies.latin.regular,
  },

  privacyCard: {
    flexDirection: "row",
    gap: 14,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },

  privacyCopy: {
    flex: 1,
    gap: 4,
  },

  privacyTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  privacyBody: {
    color: palette.textSecondary,
    fontSize: 14,
    lineHeight: 21,

    fontFamily: fontFamilies.latin.regular,
  },

  result: {
    gap: 14,
    borderWidth: 1,
    borderColor: palette.border,
    borderTopWidth: 4,
    borderTopColor: palette.accent,
    backgroundColor: palette.surface,
    borderRadius: radius.xl,
    padding: 20,
  },

  memberCopy: {
    gap: 3,
  },

  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: palette.accentSoft,
  },

  chipText: {
    color: palette.text,
    fontSize: 12,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  chipStrong: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: palette.header,
  },

  chipStrongText: {
    color: palette.textOnNavy,
    fontSize: 12,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  consentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderRadius: 15,
    backgroundColor: palette.backgroundElement,
  },

  consentText: {
    flex: 1,
    color: palette.text,
    fontSize: 14,
    lineHeight: 21,

    fontFamily: fontFamilies.latin.regular,
  },

  name: {
    color: palette.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  phone: {
    color: palette.textSecondary,
    fontSize: 16,

    fontFamily: fontFamilies.latin.regular,
  },

  medList: {
    gap: 10,
    marginTop: 10,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },

  sectionLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  sectionTitle: {
    color: palette.textOnNavy,
    fontSize: 17,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  medCount: {
    color: palette.accent,
    fontSize: 14,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  medSurface: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    backgroundColor: palette.background,
    overflow: "hidden",
  },

  medRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  medDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.border,
  },

  medPressed: {
    backgroundColor: palette.surface,
  },

  medAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    maxWidth: "40%",
    flexShrink: 1,
  },

  medActionText: {
    color: palette.text,
    fontSize: 13,
    fontFamily: fontFamilies.latin.bold,
    flexShrink: 1,
  },

  medInfo: {
    flex: 1,
    gap: 2,
  },

  medName: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  medMeta: {
    color: palette.textSecondary,
    fontSize: 14,

    fontFamily: fontFamilies.latin.regular,
  },
});
