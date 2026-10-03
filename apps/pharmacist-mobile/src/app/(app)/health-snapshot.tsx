import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, radius } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

const palette = Colors.light;

const measurements = [
  ["Blood Pressure", "systolic", "diastolic", "mmHg"],
  ["Pulse", "pulse", "", "bpm"],
  ["Random Blood Sugar", "sugar", "", "mg/dL"],
  ["SpO2", "spo2", "", "%"],
  ["Weight", "weight", "", "kg"],
] as const;

export default function HealthSnapshotScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showCompletion, setShowCompletion] = useState(false);

  const continueToPurchase = async () => {
    if (!params.memberId) {
      setError("A verified customer is required to save a health screening.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await apiClient.request("/health/screenings", {
        method: "POST",
        body: JSON.stringify({
          memberId: params.memberId,
          hospitalId: params.hospitalId,
          hospitalName: params.hospitalName,
          doctorName: params.doctorName,
          diagnosticNotes: params.diagnosticNotes,
          prescriptionNotes: params.prescriptionNotes,
          measurements: {
            bloodPressure: `${params.systolic}/${params.diastolic} mmHg`,
            pulse: `${params.pulse} bpm`,
            randomBloodSugar: `${params.sugar} mg/dL`,
            spo2: `${params.spo2}%`,
            weight: `${params.weight} kg`,
          },
        }),
      });

      if (params.fromPurchase === "true") {
        router.replace("/");
      } else {
        setShowCompletion(true);
      }
    } catch (requestError) {
      console.error("[v0] Failed to save screening:", requestError);
      setError("Could not save this screening. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <Modal visible={showCompletion} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Health Check Complete</Text>
              <Text style={styles.modalBody}>
                The health check has been recorded successfully.\n\nWould you
                like to purchase medication too?
              </Text>
              <PrimaryButton
                label="Buy Medication"
                onPress={() =>
                  router.replace({
                    pathname: "/(app)/purchase",
                    params: {
                      customerType: params.customerType ?? "existing",
                      memberId: params.memberId,
                      customerName: params.customerName ?? "",
                      healthCheck: "recorded",
                    },
                  })
                }
              />
              <SecondaryButton
                label="Skip & Go Home"
                onPress={() => router.replace("/")}
              />
            </View>
          </View>
        </Modal>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Pharmacist workspace"
            onBack={() => router.back()}
          />

          <Text style={styles.kicker}>HEALTH SNAPSHOT</Text>

          <Text style={styles.title}>Today&apos;s measurements</Text>

          <Text style={styles.body}>
            Review the screening values with the customer before continuing.
          </Text>

          <View style={styles.card}>
            {measurements.map(([label, first, second, unit]) => (
              <View key={label} style={styles.measurement}>
                <Text style={styles.label}>{label}</Text>

                <Text style={styles.value}>
                  {params[first]}
                  {second ? ` / ${params[second]}` : ""}{" "}
                  <Text style={styles.unit}>{unit}</Text>
                </Text>
              </View>
            ))}
          </View>

          <Notice tone="success">
            These are screening measurements, not a diagnosis.
          </Notice>

          {error ? <Notice>{error}</Notice> : null}

          <PrimaryButton
            label={busy ? "Saving screening…" : "Continue to purchase"}
            onPress={continueToPurchase}
            disabled={busy}
          />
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
    paddingBottom: 40,
    gap: 16,
  },

  kicker: {
    color: palette.textOnNavy,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginTop: 10,

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  body: {
    color: palette.textOnNavy,
    fontSize: 16,
    lineHeight: 24,

    fontFamily: fontFamilies.latin.regular,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: palette.overlay,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 520,
    borderRadius: radius.card,
    padding: 24,
    gap: 16,
    backgroundColor: palette.surface,
  },
  modalTitle: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",

    fontFamily: fontFamilies.latin.bold,
  },
  modalBody: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",

    fontFamily: fontFamilies.latin.regular,
  },

  card: {
    padding: 20,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
  },

  measurement: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    gap: 5,
  },

  label: {
    color: palette.textSecondary,
    fontSize: 15,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  value: {
    color: palette.text,
    fontSize: 23,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  unit: {
    color: palette.textSecondary,
    fontSize: 15,
    fontWeight: "600",

    fontFamily: fontFamilies.latin.semiBold,
  },
});
