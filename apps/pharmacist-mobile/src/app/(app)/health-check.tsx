import { VitalsPanel } from "@/components/vitals-panel";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

const hospitals = [
  { id: "city-care", name: "City Care Hospital" },
  { id: "grande-international", name: "Grande International Hospital" },
  { id: "norvic-international", name: "Norvic International Hospital" },
  { id: "hams", name: "HAMS Hospital" },
  { id: "civil-service", name: "Civil Service Hospital" },
  { id: "other", name: "Other" },
] as const;

export default function HealthCheckScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    memberId?: string;
    customerName?: string;
    phone?: string;
    customerType?: string;
    fromPurchase?: string;
  }>();

  const [hospital, setHospital] = useState<(typeof hospitals)[number] | null>(
    null,
  );
  const [doctorName, setDoctorName] = useState("");
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [pulse, setPulse] = useState("");
  const [sugar, setSugar] = useState("");
  const [spo2, setSpo2] = useState("");
  const [weight, setWeight] = useState("");
  const [diagnosticNotes, setDiagnosticNotes] = useState("");
  const [showHospitals, setShowHospitals] = useState(false);
  const [error, setError] = useState("");

  const continueToSnapshot = () => {
    if (!hospital) {
      setError("pharmacist-health-check:please_select_a_hospital_a0eecc");
      return;
    }

    if (!doctorName.trim()) {
      setError("pharmacist-health-check:please_enter_the_doctor_s_name_f2a953");
      return;
    }

    if (
      ![systolic, diastolic, pulse, sugar, spo2, weight].some((value) =>
        value.trim(),
      )
    ) {
      setError("common:invalid_vitals");
      return;
    }

    if (Boolean(systolic.trim()) !== Boolean(diastolic.trim())) {
      setError("common:invalid_vitals");
      return;
    }

    const entered = [systolic, diastolic, pulse, sugar, spo2, weight].filter(
      (value) => value.trim(),
    );
    if (
      entered.some(
        (value) => !Number.isFinite(Number(value)) || Number(value) <= 0,
      ) ||
      (spo2.trim() && Number(spo2) > 100)
    ) {
      setError("common:invalid_vitals");
      return;
    }

    router.push({
      pathname: "/(app)/health-snapshot",
      params: {
        ...params,
        hospitalId: hospital.id,
        hospitalName: hospital.name,
        doctorName: doctorName.trim(),
        systolic,
        diastolic,
        pulse,
        sugar,
        spo2,
        weight,
        diagnosticNotes,
      },
    });
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <Modal
          visible={showHospitals}
          transparent
          animationType="fade"
          onRequestClose={() => setShowHospitals(false)}
        >
          <SafeAreaProvider>
            <SafeAreaView style={styles.modalSafe}>
              <Pressable
                style={styles.modalBackdrop}
                onPress={() => setShowHospitals(false)}
              >
                <ScrollView
                  style={styles.modalCard}
                  contentContainerStyle={{ gap: 8 }}
                  keyboardShouldPersistTaps="handled"
                >
                  <Pressable onPress={(event) => event.stopPropagation()}>
                    <Text style={styles.modalTitle}>
                      {"pharmacist-health-check:select_hospital_77d65e"}
                    </Text>
                    {hospitals.map((option) => (
                      <Pressable
                        key={option.id}
                        accessibilityRole="radio"
                        accessibilityState={{
                          selected: hospital?.id === option.id,
                        }}
                        style={styles.hospitalOption}
                        onPress={() => {
                          setHospital(option);
                          setShowHospitals(false);
                          setError("");
                        }}
                      >
                        <Text style={styles.radio}>
                          {hospital?.id === option.id ? "●" : "○"}
                        </Text>
                        <Text style={styles.optionLabel}>{option.name}</Text>
                      </Pressable>
                    ))}
                  </Pressable>
                </ScrollView>
              </Pressable>
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />
          {params.memberId ? <VitalsPanel memberId={params.memberId} /> : null}
          <Text style={styles.body}>{"common:measurement_reference"}</Text>
          <Text style={styles.kicker}>
            {"pharmacist-health-check:health_check_649a44"}
          </Text>
          <Text style={styles.title}>
            {"pharmacist-health-check:complete_today_s_basic_screening_1e65d5"}
          </Text>
          <Text style={styles.body}>
            {
              "pharmacist-health-check:record_the_customer_s_measurements_before_starting_the_purchase_0ff0a8"
            }
          </Text>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>
              {"pharmacist-health-check:hospital_doctor_ad3e58"}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="pharmacist-health-check:select_hospital_7cb146"
              style={styles.selector}
              onPress={() => setShowHospitals(true)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>
                  {"pharmacist-health-check:hospital_dbb927"}
                </Text>
                <Text
                  style={[
                    styles.selectorValue,
                    !hospital && styles.placeholder,
                  ]}
                >
                  {hospital?.name ??
                    "pharmacist-health-check:select_hospital_7cb146"}
                </Text>
              </View>
              <Text style={styles.chevron}>⌄</Text>
            </Pressable>
            <Field
              label="pharmacist-health-check:doctor_name_18cc52"
              value={doctorName}
              onChangeText={setDoctorName}
              placeholder="Dr. Raj Sharma"
              onLightSurface
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>
              {"pharmacist-health-check:basic_screening_82acbc"}
            </Text>
            <Text style={styles.sectionTitle}>
              {"pharmacist-health-check:blood_pressure_d107bf"}
            </Text>
            <View style={styles.row}>
              <Field
                label="pharmacist-health-check:systolic_9b2c3e"
                compact
                value={systolic}
                onChangeText={setSystolic}
                placeholder="120"
                keyboardType="number-pad"
                onLightSurface
              />
              <Field
                label="pharmacist-health-check:diastolic_2d173b"
                compact
                value={diastolic}
                onChangeText={setDiastolic}
                placeholder="80"
                keyboardType="number-pad"
                onLightSurface
              />
            </View>
            <Field
              label="pharmacist-health-check:pulse_bpm_5fbe44"
              value={pulse}
              onChangeText={setPulse}
              placeholder="72"
              keyboardType="number-pad"
              onLightSurface
            />
            <Field
              label="pharmacist-health-check:random_blood_sugar_mg_dl_154ba9"
              value={sugar}
              onChangeText={setSugar}
              placeholder="94"
              keyboardType="number-pad"
              onLightSurface
            />
            <Field
              label="pharmacist-health-check:spo2_ba357f"
              value={spo2}
              onChangeText={setSpo2}
              placeholder="98"
              keyboardType="number-pad"
              onLightSurface
            />
            <Field
              label="pharmacist-health-check:weight_kg_d24983"
              value={weight}
              onChangeText={setWeight}
              placeholder="78"
              keyboardType="number-pad"
              onLightSurface
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>
              {"pharmacist-health-check:diagnostic_notes_e62701"}
            </Text>
            <NotesField
              label="pharmacist-health-check:diagnostic_clinical_notes_e9a5da"
              value={diagnosticNotes}
              onChangeText={setDiagnosticNotes}
              placeholder="pharmacist-health-check:enter_doctor_s_observations_symptoms_diagnosis_or_recommendations_4d5c77"
            />
          </View>

          {error ? <Notice>{error}</Notice> : null}
          <PrimaryButton
            label="pharmacist-health-check:continue_to_health_snapshot_f0a96a"
            onPress={continueToSnapshot}
          />
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

function NotesField({
  label,
  value,
  onChangeText,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.notesField}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.textSecondary}
        multiline
        textAlignVertical="top"
        style={styles.notesInput}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingBottom: 40, gap: 16 },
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
    lineHeight: 37,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },
  body: {
    color: palette.textOnNavy,
    opacity: 0.82,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fontFamilies.latin.regular,
  },
  card: {
    gap: 16,
    padding: 20,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  sectionLabel: {
    color: palette.textSecondary,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1.1,

    fontFamily: fontFamilies.latin.bold,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  fieldLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  selector: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: palette.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectorValue: {
    color: palette.text,
    fontSize: 17,
    marginTop: 4,
    fontFamily: fontFamilies.latin.regular,
  },
  placeholder: { color: palette.textSecondary },
  chevron: {
    color: palette.textSecondary,
    fontSize: 24,
    fontFamily: fontFamilies.latin.regular,
  },
  notesField: { gap: 8 },
  notesInput: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    padding: 14,
    color: palette.text,
    fontSize: 16,
    lineHeight: 22,
    backgroundColor: palette.surface,

    fontFamily: fontFamilies.latin.regular,
  },
  modalSafe: { flex: 1, backgroundColor: palette.overlay },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    maxHeight: "100%",
    flexGrow: 0,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    borderRadius: radius.card,
    padding: 24,
    gap: 8,
    backgroundColor: palette.surface,
  },
  modalTitle: {
    color: palette.text,
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 8,

    fontFamily: fontFamilies.latin.bold,
  },
  hospitalOption: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  radio: {
    color: palette.success,
    fontSize: 23,
    width: 26,
    textAlign: "center",
    fontFamily: fontFamilies.latin.regular,
  },
  optionLabel: {
    color: palette.text,
    fontSize: 16,
    flex: 1,
    fontFamily: fontFamilies.latin.regular,
  },
});
