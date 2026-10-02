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
import { storeConfig } from "@/config/store-config";
import { Colors } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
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
      setMessage("Enter a valid phone number to search.");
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
      setMessage("Could not search right now. Try again.");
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
      setMessage("Enter a valid phone number to search.");
      setBlocked(false);
      return;
    }

    if (member) {
      setMessage(
        `${member.fullName} is already an active member on this number. Use "Add new medication" instead of enrolling again.`,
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
            `${response.member.fullName} is already an active member on this number. Use "Add new medication" instead of enrolling again.`,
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
        setMessage("Could not verify this number right now. Try again.");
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
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Pharmacist workspace"
            onBack={() => router.back()}
          />

          <Text style={styles.kicker}>CUSTOMER LOOKUP</Text>

          <Text style={styles.title}>Find a returning{`\n`}customer.</Text>

          <Text style={[styles.body, styles.pageCopy]}>
            Search by phone number. If they are already{`\n`}
            enrolled, record today&apos;s medicines without{`\n`}
            repeating consent.
          </Text>

          <View style={styles.card}>
            <Field
              label="Customer phone number"
              value={phone}
              onChangeText={(value) => {
                setPhone(value);
                resetResult();
              }}
              placeholder="+977 9800000000"
              keyboardType="phone-pad"
            />
            <MaterialCommunityIcons
              name="magnify"
              size={31}
              color={palette.textOnAccent}
            />

            <PrimaryButton
              label={busy ? "Searching…" : "Search customer"}
              onPress={search}
              disabled={busy}
            />
          </View>

          {message ? <Notice>{message}</Notice> : null}

          {member ? (
            <>
              <View style={styles.result}>
                <View style={styles.resultHeader}>
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={26}
                    color={palette.teal}
                  />

                  <Text style={styles.resultKicker}>
                    Enrolled customer found
                  </Text>
                </View>

                <View style={styles.memberRow}>
                  <View style={styles.memberIcon}>
                    <MaterialCommunityIcons
                      name="account"
                      size={30}
                      color={palette.gold}
                    />
                  </View>

                  <View style={styles.memberCopy}>
                    <Text style={styles.name}>{member.fullName}</Text>
                    <Text style={styles.phone}>{member.phone_number}</Text>
                  </View>

                  <View style={styles.memberBadge}>
                    <Text style={styles.memberBadgeText}>
                      MayaHealth Member
                    </Text>
                  </View>
                </View>

                <Text style={styles.mayaId}>Maya ID: {member.mayaId}</Text>
                <Text style={styles.identified}>
                  Customer identified successfully.
                </Text>
                <PrimaryButton
                  label="Choose service"
                  onPress={continueToServiceSelection}
                />

                <View style={styles.consentRow}>
                  <MaterialCommunityIcons
                    name="shield-check-outline"
                    size={26}
                    color={palette.teal}
                  />

                  <Text style={styles.consentText}>
                    Consent is active. You can add this visit&apos;s medication.
                  </Text>
                </View>
              </View>

              {medications.length > 0 ? (
                <View style={styles.medList}>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionLabel}>
                      <MaterialCommunityIcons
                        name="pill"
                        size={25}
                        color={palette.gold}
                      />

                      <Text style={styles.sectionTitle}>
                        Current medication
                      </Text>
                    </View>

                    <Text style={styles.medCount}>
                      {medications.length} medications
                    </Text>
                  </View>

                  {medications.map((medication) => (
                    <View key={medication._id} style={styles.medRow}>
                      <View style={styles.medInfo}>
                        <Text style={styles.medName}>{medication.name}</Text>

                        <Text style={styles.medMeta}>
                          {medication.dosage || ""}
                        </Text>
                      </View>

                      <SecondaryButton
                        label="Continue  ›"
                        onPress={() => continueMedication(medication)}
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <Notice>No active medication on file for this customer.</Notice>
              )}

              <SecondaryButton
                label="＋  Add new medication                         ›"
                onPress={addNewMedication}
              />
            </>
          ) : null}

          {searched && !member && !busy ? (
            <Notice>
              No enrolled customer found for this number. Enroll them below.
            </Notice>
          ) : null}

          {!member && !blocked ? (
            <View style={styles.enrollCard}>
              <MaterialCommunityIcons
                name="account-plus-outline"
                size={50}
                color={palette.gold}
              />

              <Text style={styles.enrollTitle}>New customer?</Text>

              <Text style={styles.enrollBody}>
                If the customer is not registered yet,{`\n`}
                you can enroll them in MayaHealth.
              </Text>

              <PrimaryButton
                label="Enroll New Customer"
                onPress={enrollNewCustomer}
              />
            </View>
          ) : null}

          <View style={styles.privacyCard}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={28}
              color={palette.navy}
            />

            <View style={styles.privacyCopy}>
              <Text style={styles.privacyTitle}>Your privacy matters</Text>

              <Text style={styles.privacyBody}>
                We only use this information to help you{`\n`}
                serve the customer and keep their health records safe.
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
    borderRadius: 20,
    padding: 22,
    marginTop: -12,
    backgroundColor: palette.surface,
    shadowColor: palette.navy,
    shadowOpacity: 0.09,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },

  enrollCard: {
    gap: 12,
    padding: 26,
    borderRadius: 22,
    backgroundColor: palette.cream,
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
    backgroundColor: palette.infoSoft,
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
    gap: 12,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    backgroundColor: palette.successSoft,
    borderRadius: 20,
    padding: 20,
  },

  resultKicker: {
    color: palette.teal,
    fontSize: 16,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },
  mayaId: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
    fontFamily: fontFamilies.latin.bold,
  },
  identified: {
    color: palette.teal,
    fontSize: 15,
    fontWeight: "600",
    fontFamily: fontFamilies.latin.semiBold,
  },

  resultHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  memberIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: palette.successSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  memberCopy: {
    flex: 1,
    gap: 3,
  },

  memberBadge: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: palette.successSoft,
  },

  memberBadgeText: {
    color: palette.teal,
    fontSize: 11,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  consentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderRadius: 15,
    backgroundColor: palette.successSoft,
  },

  consentText: {
    flex: 1,
    color: palette.teal,
    fontSize: 14,
    lineHeight: 21,

    fontFamily: fontFamilies.latin.regular,
  },

  name: {
    color: palette.text,
    fontSize: 19,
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
    color: palette.textOnNavy,
    fontSize: 14,

    fontFamily: fontFamilies.latin.regular,
  },

  medRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: 17,
    padding: 16,
    backgroundColor: palette.surface,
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
