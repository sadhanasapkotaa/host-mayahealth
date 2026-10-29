import { message as uiMessage } from "@mayahealth/i18n/core";
import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { apiClient } from "@/lib/api-client";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

const measurements = [
  [
    "pharmacist-health-snapshot:blood_pressure_a8127d",
    "systolic",
    "diastolic",
    "mmHg",
  ],
  ["common:pulse", "pulse", "", "bpm"],
  [
    "pharmacist-health-snapshot:random_blood_sugar_a436b8",
    "sugar",
    "",
    "mg/dL",
  ],
  ["common:spo2", "spo2", "", "%"],
  ["common:weight", "weight", "", "kg"],
] as const;

export default function HealthSnapshotScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string>>();
  const [clinicalEligible, setClinicalEligible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showCompletion, setShowCompletion] = useState(false);

  const continueToPurchase = async () => {
    if (!params.memberId) {
      setError(
        "pharmacist-health-snapshot:a_verified_customer_is_required_to_save_a_health_screening_22b356",
      );
      return;
    }

    setBusy(true);
    setError("");

    try {
      await apiClient.request("/health/screenings", {
        method: "POST",
        body: JSON.stringify({
          clinicalEligible,
          memberId: params.memberId,
          hospitalId: params.hospitalId,
          hospitalName: params.hospitalName,
          doctorName: params.doctorName,
          diagnosticNotes: params.diagnosticNotes,
          vitals: Object.fromEntries(
            [
              ["systolic", params.systolic],
              ["diastolic", params.diastolic],
              ["pulse", params.pulse],
              ["randomBloodSugar", params.sugar],
              ["spo2", params.spo2],
              ["weight", params.weight],
            ]
              .filter(([, value]) => value?.trim())
              .map(([key, value]) => [key, Number(value)]),
          ),
        }),
      });

      if (params.fromPurchase === "true") {
        router.replace("/");
      } else {
        setShowCompletion(true);
      }
    } catch (requestError) {
      console.error("[v0] Failed to save screening:", requestError);
      setError(
        "pharmacist-health-snapshot:could_not_save_this_screening_try_again_e7a329",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <Modal
          visible={showCompletion}
          transparent
          animationType="fade"
          onRequestClose={() => router.replace("/")}
        >
          <SafeAreaProvider>
            <SafeAreaView style={styles.modalBackdrop}>
              <ScrollView
                style={styles.modalCard}
                contentContainerStyle={{ gap: 16 }}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.modalTitle}>
                  {"pharmacist-health-snapshot:health_check_complete_b12f94"}
                </Text>
                <Text style={styles.modalBody}>
                  {
                    "pharmacist-health-snapshot:the_health_check_has_been_recorded_successfully_n_nwould_you_like_c1aecf"
                  }
                </Text>
                <PrimaryButton
                  label="pharmacist-health-snapshot:record_medicines_a6cd97"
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
                  label="pharmacist-health-snapshot:skip_go_home_d59cb2"
                  onPress={() => router.replace("/")}
                />
              </ScrollView>
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />

          <Text style={styles.kicker}>
            {"pharmacist-health-snapshot:health_snapshot_6ef23e"}
          </Text>

          <Text style={styles.title}>
            {"pharmacist-health-snapshot:today_s_measurements_8b7185"}
          </Text>

          <Text style={styles.body}>
            {
              "pharmacist-health-snapshot:review_the_screening_values_with_the_customer_before_continuing_9a1228"
            }
          </Text>

          <View style={styles.card}>
            {measurements
              .filter(([, first]) => params[first]?.trim())
              .map(([label, first, second, unit]) => (
                <View key={label} style={styles.measurement}>
                  <Text style={styles.label}>{label}</Text>

                  <Text style={styles.value}>
                    {params[first]}
                    {second
                      ? uiMessage("pharmacist-health-snapshot:value_c0ba24", {
                          v0: params[second],
                        })
                      : ""}{" "}
                    <Text style={styles.unit}>{unit}</Text>
                  </Text>
                </View>
              ))}
          </View>

          <Notice tone="success">
            {
              "pharmacist-health-snapshot:these_are_screening_measurements_not_a_diagnosis_53869f"
            }
          </Notice>

          <SecondaryButton
            label={
              clinicalEligible
                ? "common:points_check_eligible_confirmed"
                : "common:points_confirm_check_eligible"
            }
            onPress={() => setClinicalEligible(!clinicalEligible)}
            disabled={busy}
          />
          {error ? <Notice>{error}</Notice> : null}

          <PrimaryButton
            label={
              busy
                ? "pharmacist-health-snapshot:saving_screening_cf5391"
                : "pharmacist-health-snapshot:continue_to_record_medicines_bc1db3"
            }
            onPress={continueToPurchase}
            loading={busy}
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
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1.4,
    marginTop: 10,

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    fontWeight: "700",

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
    maxHeight: "100%",
    flexGrow: 0,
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
    fontWeight: "700",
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
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  unit: {
    color: palette.textSecondary,
    fontSize: 15,
    fontWeight: "600",

    fontFamily: fontFamilies.latin.semiBold,
  },
});
