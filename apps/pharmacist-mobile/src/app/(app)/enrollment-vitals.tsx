import { reviewColors } from "@mayahealth/theme/tokens";
import { useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import {
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";
import { apiClient } from "@/lib/api-client";
import { demoSkipOtp } from "@/lib/demo-mode";

type Vitals =
  "systolic" | "diastolic" | "pulse" | "randomBloodSugar" | "weight" | "spo2";
type Enrolled = {
  memberId: string;
  mayaId: string;
  fullName: string;
  phone: string;
};
const measurements: Array<{ key: Vitals; label: string; unit: string }> = [
  { key: "pulse", label: "Pulse", unit: "bpm" },
  { key: "randomBloodSugar", label: "Random blood sugar", unit: "mg/dL" },
  { key: "weight", label: "Weight", unit: "kg" },
  { key: "spo2", label: "Oxygen saturation (SpO2)", unit: "%" },
];
const palette = Colors.light;

export default function EnrollmentVitalsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    phone?: string;
    customerName?: string;
  }>();
  const [name, setName] = useState(params.customerName ?? "");
  const [phone, setPhone] = useState(params.phone ?? "");
  const [values, setValues] = useState<Record<Vitals, string>>({
    systolic: "",
    diastolic: "",
    pulse: "",
    randomBloodSugar: "",
    weight: "",
    spo2: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [enrolled, setEnrolled] = useState<Enrolled | null>(null);
  const requestId = useRef<string | null>(null);
  const submitting = useRef(false);

  async function save() {
    if (submitting.current || enrolled || !demoSkipOtp) return;
    if (!name.trim()) {
      setError("Enter the customer's name.");
      return;
    }
    if (!/^9\d{9}$/.test(phone.replace(/\D/g, ""))) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    if (Boolean(values.systolic.trim()) !== Boolean(values.diastolic.trim())) {
      setError("Enter both blood pressure readings or leave both blank.");
      return;
    }
    const vitals: Partial<Record<Vitals, number>> = {};
    for (const key of Object.keys(values) as Vitals[]) {
      const text = values[key].trim();
      if (!text) continue;
      const number = Number(text);
      if (
        !/^\d+(?:\.\d+)?$/.test(text) ||
        !Number.isFinite(number) ||
        (key === "spo2" ? number < 0 || number > 100 : number <= 0)
      ) {
        setError(
          key === "spo2"
            ? "Oxygen saturation must be between 0 and 100%."
            : "Readings must be positive numbers. Leave unmeasured readings blank.",
        );
        return;
      }
      vitals[key] = number;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    requestId.current ??= randomUUID();
    try {
      const result = await apiClient.request<Enrolled>("/members/demo-enroll", {
        method: "POST",
        body: JSON.stringify({
          requestId: requestId.current,
          fullName: name.trim(),
          phone: phone.replace(/\D/g, ""),
          consentAccepted: true,
          vitals,
        }),
      });
      Keyboard.dismiss();
      setEnrolled(result);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save enrollment. Try again.",
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function measurement(key: Vitals, label: string, unit: string) {
    return (
      <View key={key} style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.inputRow}>
          <TextInput
            accessibilityLabel={`${label}, ${unit}`}
            style={styles.input}
            value={values[key]}
            onChangeText={(value) =>
              setValues((previous) => ({ ...previous, [key]: value }))
            }
            placeholder="Not measured"
            keyboardType="decimal-pad"
            editable={!busy && !enrolled}
          />
          <Text style={styles.unit}>{unit}</Text>
        </View>
      </View>
    );
  }

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.safe}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <Header onBack={() => router.back()} />
            <Text style={styles.title}>Enroll customer</Text>
            <Text style={styles.copy}>
              Add their details and today's readings. Leave anything not
              measured blank.
            </Text>
            {!demoSkipOtp && (
              <Notice>Demo enrollment is unavailable in this build.</Notice>
            )}
            <View style={styles.form}>
              <Text style={styles.section}>Customer details</Text>
              <Text style={styles.label}>Full name</Text>
              <TextInput
                accessibilityLabel="Customer full name"
                value={name}
                onChangeText={setName}
                placeholder="Enter name"
                style={styles.textInput}
                editable={!busy && !enrolled}
                maxLength={120}
              />
              <Text style={styles.label}>Mobile number</Text>
              <TextInput
                accessibilityLabel="Customer mobile number"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                style={styles.textInput}
                editable={!busy && !enrolled}
                maxLength={20}
              />
              <Text style={styles.note}>
                Demo: phone number remains unverified.
              </Text>
              <View style={styles.divider} />
              <Text style={styles.section}>
                Vital signs <Text style={styles.note}>Optional</Text>
              </Text>
              <Text style={styles.label}>Blood pressure</Text>
              <View style={styles.bp}>
                <View style={styles.bpField}>
                  {measurement("systolic", "Systolic", "mmHg")}
                </View>
                <View style={styles.bpField}>
                  {measurement("diastolic", "Diastolic", "mmHg")}
                </View>
              </View>
              {measurements.map(({ key, label, unit }) =>
                measurement(key, label, unit),
              )}
            </View>
            {error && <Notice tone="error">{error}</Notice>}
            {enrolled && (
              <Notice tone="success">
                Customer enrolled. Maya ID: {enrolled.mayaId}
              </Notice>
            )}
          </ScrollView>
          <View style={styles.footer}>
            <PrimaryButton
              label={
                enrolled
                  ? "Continue to services"
                  : busy
                    ? "Saving enrollment"
                    : "Create Maya ID"
              }
              disabled={busy || !demoSkipOtp}
              onPress={
                enrolled
                  ? () =>
                      router.replace({
                        pathname: "/(app)/service-select",
                        params: {
                          memberId: enrolled.memberId,
                          customerName: enrolled.fullName,
                          phone: enrolled.phone,
                          customerType: "demo",
                        },
                      })
                  : save
              }
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { gap: 14, paddingBottom: 24 },
  title: {
    fontSize: 28,
    color: palette.textOnNavy,
    fontFamily: fontFamilies.latin.semiBold,
  },
  copy: { fontSize: 15, lineHeight: 22, color: palette.textOnNavy },
  form: { padding: 18, gap: 12, backgroundColor: reviewColors.surface, borderRadius: 12 },
  section: {
    fontSize: 18,
    color: palette.header,
    fontFamily: fontFamilies.latin.semiBold,
  },
  label: { fontSize: 14, color: palette.header },
  note: { fontSize: 13, color: palette.textSecondary },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: reviewColors.enrollmentBorder,
    borderRadius: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    padding: 10,
    fontSize: 16,
    color: palette.header,
  },
  textInput: {
    minHeight: 48,
    padding: 10,
    borderWidth: 1,
    borderColor: reviewColors.enrollmentBorder,
    borderRadius: 6,
    fontSize: 16,
    color: palette.header,
  },
  unit: { fontSize: 13, color: palette.textSecondary, paddingRight: 10 },
  field: { gap: 6 },
  bp: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  bpField: { flex: 1, minWidth: 130 },
  divider: { height: 1, backgroundColor: reviewColors.border, marginVertical: 8 },
  footer: { paddingVertical: 12 },
});
