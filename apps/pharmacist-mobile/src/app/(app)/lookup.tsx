import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, Spacing } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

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

  const addNewMedication = () => {
    if (!member) return;

    router.push({
      pathname: "/purchase",
      params: {
        customerType: "existing",
        memberId: member._id,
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
      <ScrollView contentContainerStyle={styles.content}>
        <Header storeName={storeConfig.storeName} eyebrow="Customer lookup" />

        <Text style={styles.back} onPress={() => router.back()}>
          ← Back
        </Text>

        <Text style={styles.kicker}>CUSTOMER VISIT</Text>

        <Text style={styles.title}>Find a returning customer.</Text>

        <Text style={styles.body}>
          Search by phone number. If they are already enrolled, record
          today&apos;s medicines without repeating consent.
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

          <PrimaryButton
            label={busy ? "Searching…" : "Search customer"}
            onPress={search}
            disabled={busy}
          />
        </View>

        {message ? <Notice>{message}</Notice> : null}

        {member ? (
          <View style={styles.result}>
            <Text style={styles.resultKicker}>ENROLLED CUSTOMER FOUND</Text>

            <Text style={styles.name}>{member.fullName}</Text>

            <Text style={styles.phone}>{member.phone_number}</Text>

            <Notice tone="success">
              Consent is active. You can add this visit&apos;s medication.
            </Notice>

            {medications.length > 0 ? (
              <View style={styles.medList}>
                <Text style={styles.sectionTitle}>Current medication</Text>

                {medications.map((medication) => (
                  <View key={medication._id} style={styles.medRow}>
                    <View style={styles.medInfo}>
                      <Text style={styles.medName}>{medication.name}</Text>

                      <Text style={styles.medMeta}>
                        {[medication.dosage, medication.frequency]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>

                      {medication.instructions ? (
                        <Text style={styles.medMeta}>
                          {medication.instructions}
                        </Text>
                      ) : null}
                    </View>

                    <SecondaryButton
                      label="Continue this medication"
                      onPress={() => continueMedication(medication)}
                    />
                  </View>
                ))}
              </View>
            ) : (
              <Notice>No active medication on file for this customer.</Notice>
            )}

            <PrimaryButton
              label="Add new medication"
              onPress={addNewMedication}
            />
          </View>
        ) : null}

        {searched && !member && !busy ? (
          <Notice>
            No enrolled customer found for this number. Enroll them below.
          </Notice>
        ) : null}

        {blocked ? null : (
          <SecondaryButton
            label="Enroll new customer"
            onPress={enrollNewCustomer}
          />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 40,
    gap: Spacing.two,
  },

  back: {
    color: "#0E7490",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 8,
  },

  kicker: {
    color: palette.textSecondary,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 22,
  },

  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
  },

  body: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
  },

  card: {
    gap: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 20,
    padding: 18,
    marginTop: 12,
  },

  result: {
    gap: 12,
    borderWidth: 1,
    borderColor: "#99D5C8",
    backgroundColor: "#F0FDFA",
    borderRadius: 20,
    padding: 20,
  },

  resultKicker: {
    color: "#087F6A",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },

  name: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "800",
  },

  phone: {
    color: palette.textSecondary,
    fontSize: 16,
  },

  medList: {
    gap: 10,
    marginTop: 4,
  },

  sectionTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: "800",
  },

  medRow: {
    gap: 8,
    borderWidth: 1,
    borderColor: "#CDEAE4",
    borderRadius: 14,
    padding: 12,
    backgroundColor: "#FFFFFF",
  },

  medInfo: {
    gap: 2,
  },

  medName: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "700",
  },

  medMeta: {
    color: palette.textSecondary,
    fontSize: 14,
  },
});
