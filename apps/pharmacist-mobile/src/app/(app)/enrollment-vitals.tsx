import { normalizePhone } from "@mayahealth/types/phone";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { reviewColors } from "@mayahealth/theme/tokens";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { ApiResponseError } from "@mayahealth/api";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import {
  Header,
  Notice,
  PrimaryButton,
  SecondaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";
import { enrollmentError } from "@/lib/enrollment-client";
import type {
  EnrollmentRequest,
  EnrollmentResult,
} from "@mayahealth/types/pharmacist";
import { apiClient } from "@/lib/api-client";
import { clearEnrollment, enrollmentStore } from "@/lib/enrollment-store";

type Vitals =
  "systolic" | "diastolic" | "pulse" | "randomBloodSugar" | "weight" | "spo2";
type Enrolled = EnrollmentResult;
const measurements: { key: Vitals; label: string; unit: string }[] = [
  {
    key: "pulse",
    label: "pharmacist-enrollment-vitals:pulse_b3cc66",
    unit: "bpm",
  },
  {
    key: "randomBloodSugar",
    label: "pharmacist-enrollment-vitals:random_blood_sugar_5b12fd",
    unit: "mg/dL",
  },
  {
    key: "weight",
    label: "pharmacist-enrollment-vitals:weight_69c0b8",
    unit: "kg",
  },
  {
    key: "spo2",
    label: "pharmacist-enrollment-vitals:oxygen_saturation_spo2_bfe955",
    unit: "%",
  },
];
const palette = Colors.light;

export default function EnrollmentVitalsScreen() {
  const router = useRouter();
  const flow = enrollmentStore();
  const [name, setName] = useState(flow.draft?.name ?? "");
  const [phone] = useState(flow.phone);
  const [values, setValues] = useState<Record<Vitals, string>>(
    (flow.draft?.values as Record<Vitals, string> | undefined) ?? {
      systolic: "",
      diastolic: "",
      pulse: "",
      randomBloodSugar: "",
      weight: "",
      spo2: "",
    },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [enrolled, setEnrolled] = useState<Enrolled | null>(null);
  const active = useRef(true);
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      return () => {
        active.current = false;
      };
    }, []),
  );
  useEffect(() => {
    if (flow.requestId) enrollmentStore.setState({ draft: { name, values } });
  }, [name, values, flow.requestId]);
  const submitting = useRef(false);

  async function save() {
    if (submitting.current || enrolled) return;
    if (!flow.proof || flow.proofExpiresAt <= Date.now()) {
      enrollmentStore.setState({
        proof: null,
        proofExpiresAt: 0,
        codeExpiresAt: 0,
      });
      router.replace("/(app)/otp");
      return;
    }
    if (!name.trim()) {
      setError("pharmacist-enrollment-vitals:enter_the_customer_s_name_b359a7");
      return;
    }
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      setError(
        "pharmacist-enrollment-vitals:enter_a_valid_10_digit_mobile_number_ad201a",
      );
      return;
    }
    if (Boolean(values.systolic.trim()) !== Boolean(values.diastolic.trim())) {
      setError(
        "pharmacist-enrollment-vitals:enter_both_blood_pressure_readings_or_leave_both_blank_d05ebb",
      );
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
        (key === "spo2" ? number <= 0 || number > 100 : number <= 0)
      ) {
        setError(
          key === "spo2"
            ? "common:invalid_vitals"
            : "pharmacist-enrollment-vitals:readings_must_be_positive_numbers_leave_unmeasured_readings_blank_573348",
        );
        return;
      }
      vitals[key] = number;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const payload: EnrollmentRequest = {
        requestId: flow.requestId!,
        verificationProof: flow.proof,
        fullName: name.trim(),
        phone: normalizedPhone,
        consentAccepted: true,
        vitals,
      };
      const result = await apiClient.request<Enrolled>("/members/enroll", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (
        !active.current ||
        enrollmentStore.getState().requestId !== flow.requestId
      )
        return;
      Keyboard.dismiss();
      setEnrolled(result);
      clearEnrollment();
    } catch (cause) {
      if (
        !active.current ||
        enrollmentStore.getState().requestId !== flow.requestId
      )
        return;
      if (cause instanceof ApiResponseError && cause.status === 401) {
        enrollmentStore.setState({
          proof: null,
          proofExpiresAt: 0,
          codeExpiresAt: 0,
        });
        router.replace("/(app)/otp");
        return;
      }
      setError(
        cause instanceof ApiResponseError && cause.status === 409
          ? "pharmacist-lookup:enrollment_existing_member"
          : cause instanceof ApiResponseError && cause.status === 400
            ? "pharmacist-enrollment-vitals:could_not_save_enrollment_try_again_a7f163"
            : enrollmentError(cause),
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
            accessibilityLabel={uiMessage(
              "pharmacist-enrollment-vitals:value_value_536703",
              { v0: label, v1: unit },
            )}
            style={styles.input}
            value={values[key]}
            onChangeText={(value) =>
              setValues((previous) => ({ ...previous, [key]: value }))
            }
            placeholder="pharmacist-enrollment-vitals:not_measured_6e95bd"
            keyboardType="decimal-pad"
            editable={!busy && !enrolled}
          />
          <Text style={styles.unit}>{unit}</Text>
        </View>
      </View>
    );
  }

  if (!flow.requestId && !enrolled) return <Redirect href="/(app)/lookup" />;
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
            <Header
              onBack={() => {
                clearEnrollment();
                router.replace("/(app)/lookup");
              }}
            />
            <Text style={styles.title}>
              {"pharmacist-enrollment-vitals:enroll_customer_9b79f0"}
            </Text>
            <Text style={styles.copy}>
              {
                "pharmacist-enrollment-vitals:add_their_details_and_today_s_readings_leave_anything_not_measure_c2a3fb"
              }
            </Text>
            <View style={styles.form}>
              <Text style={styles.section}>
                {"pharmacist-enrollment-vitals:customer_details_8bded5"}
              </Text>
              <Text style={styles.label}>
                {"pharmacist-enrollment-vitals:full_name_eeb692"}
              </Text>
              <TextInput
                accessibilityLabel="pharmacist-enrollment-vitals:customer_full_name_5504b9"
                value={name}
                onChangeText={setName}
                placeholder="pharmacist-enrollment-vitals:enter_name_5df859"
                style={styles.textInput}
                editable={!busy && !enrolled}
                maxLength={120}
              />
              <Text style={styles.label}>
                {"pharmacist-enrollment-vitals:mobile_number_8e5c12"}
              </Text>
              <TextInput
                accessibilityLabel="pharmacist-enrollment-vitals:customer_mobile_number_b71fff"
                value={phone}
                keyboardType="phone-pad"
                style={styles.textInput}
                editable={false}
                maxLength={20}
              />
              <SecondaryButton
                label="pharmacist-otp:change_phone"
                disabled={busy || Boolean(enrolled)}
                onPress={() => {
                  clearEnrollment();
                  router.replace("/(app)/lookup");
                }}
              />
              <View style={styles.divider} />
              <Text style={styles.section}>
                {"pharmacist-enrollment-vitals:vital_signs_d773f8"}
                <Text style={styles.note}>
                  {"pharmacist-enrollment-vitals:optional_0c6c41"}
                </Text>
              </Text>
              <Text style={styles.label}>
                {"pharmacist-enrollment-vitals:blood_pressure_d107bf"}
              </Text>
              <View style={styles.bp}>
                <View style={styles.bpField}>
                  {measurement(
                    "systolic",
                    "pharmacist-enrollment-vitals:systolic_9b2c3e",
                    "mmHg",
                  )}
                </View>
                <View style={styles.bpField}>
                  {measurement(
                    "diastolic",
                    "pharmacist-enrollment-vitals:diastolic_2d173b",
                    "mmHg",
                  )}
                </View>
              </View>
              {measurements.map(({ key, label, unit }) =>
                measurement(key, label, unit),
              )}
            </View>
            {error && <Notice tone="error">{error}</Notice>}
            {enrolled && (
              <Notice tone="success">
                {uiMessage(
                  "pharmacist-enrollment-vitals:customer_enrolled_maya_id_value_feb33c",
                  { v0: enrolled.mayaId },
                )}
              </Notice>
            )}
          </ScrollView>
          <View style={styles.footer}>
            <PrimaryButton
              label={
                enrolled
                  ? "pharmacist-enrollment-vitals:continue_to_services_9db8d5"
                  : busy
                    ? "pharmacist-enrollment-vitals:saving_enrollment_9a9e35"
                    : "pharmacist-enrollment-vitals:create_maya_id_6c5b9e"
              }
              loading={busy}
              disabled={busy}
              onPress={
                enrolled
                  ? () =>
                      router.replace({
                        pathname: "/(app)/service-select",
                        params: {
                          memberId: enrolled.memberId,
                          customerName: enrolled.fullName,
                          phone: enrolled.phone,
                          customerType: "new",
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
  form: {
    padding: 18,
    gap: 12,
    backgroundColor: reviewColors.surface,
    borderRadius: 12,
  },
  section: {
    fontSize: 18,
    color: palette.header,
    fontFamily: fontFamilies.latin.semiBold,
  },
  label: { fontSize: 14, color: palette.header },
  note: { fontSize: 14, color: palette.textSecondary },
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
  unit: { fontSize: 14, color: palette.textSecondary, paddingRight: 10 },
  field: { gap: 6 },
  bp: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  bpField: { flex: 1, minWidth: 130 },
  divider: {
    height: 1,
    backgroundColor: reviewColors.border,
    marginVertical: 8,
  },
  footer: { paddingVertical: 12 },
});
