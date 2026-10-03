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
import { storeConfig } from "@/config/store-config";
import { Colors, radius } from "@/constants/theme";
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
  const [prescriptionNotes, setPrescriptionNotes] = useState("");
  const [showHospitals, setShowHospitals] = useState(false);
  const [error, setError] = useState("");

  const continueToSnapshot = () => {
    if (!hospital) {
      setError("Please select a hospital.");
      return;
    }

    if (!doctorName.trim()) {
      setError("Please enter the doctor's name.");
      return;
    }

    if (
      ![systolic, diastolic, pulse, sugar, spo2, weight].every((value) =>
        value.trim(),
      )
    ) {
      setError("Complete all screening measurements before continuing.");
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
        prescriptionNotes,
      },
    });
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <Modal visible={showHospitals} transparent animationType="fade">
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setShowHospitals(false)}
          >
            <Pressable
              style={styles.modalCard}
              onPress={(event) => event.stopPropagation()}
            >
              <Text style={styles.modalTitle}>Select Hospital</Text>
              {hospitals.map((option) => (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: hospital?.id === option.id }}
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
          </Pressable>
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
          <Text style={styles.kicker}>HEALTH CHECK</Text>
          <Text style={styles.title}>
            Complete today&apos;s basic screening.
          </Text>
          <Text style={styles.body}>
            Record the customer&apos;s measurements before starting the
            purchase.
          </Text>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>HOSPITAL & DOCTOR</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Select hospital"
              style={styles.selector}
              onPress={() => setShowHospitals(true)}
            >
              <View>
                <Text style={styles.fieldLabel}>Hospital</Text>
                <Text
                  style={[
                    styles.selectorValue,
                    !hospital && styles.placeholder,
                  ]}
                >
                  {hospital?.name ?? "Select hospital"}
                </Text>
              </View>
              <Text style={styles.chevron}>⌄</Text>
            </Pressable>
            <Field
              label="Doctor name"
              value={doctorName}
              onChangeText={setDoctorName}
              placeholder="Dr. Raj Sharma"
              onLightSurface
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>BASIC SCREENING</Text>
            <Text style={styles.sectionTitle}>Blood pressure</Text>
            <View style={styles.row}>
              <Field
                label="Systolic"
                value={systolic}
                onChangeText={setSystolic}
                placeholder="120"
                keyboardType="number-pad"
                onLightSurface
              />
              <Field
                label="Diastolic"
                value={diastolic}
                onChangeText={setDiastolic}
                placeholder="80"
                keyboardType="number-pad"
                onLightSurface
              />
            </View>
            <Field
              label="Pulse (bpm)"
              value={pulse}
              onChangeText={setPulse}
              placeholder="72"
              keyboardType="number-pad"
              onLightSurface
            />
            <Field
              label="Random blood sugar (mg/dL)"
              value={sugar}
              onChangeText={setSugar}
              placeholder="94"
              keyboardType="number-pad"
              onLightSurface
            />
            <Field
              label="SpO2 (%)"
              value={spo2}
              onChangeText={setSpo2}
              placeholder="98"
              keyboardType="number-pad"
              onLightSurface
            />
            <Field
              label="Weight (kg)"
              value={weight}
              onChangeText={setWeight}
              placeholder="78"
              keyboardType="number-pad"
              onLightSurface
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>DIAGNOSTIC NOTES</Text>
            <NotesField
              label="Diagnostic / Clinical Notes"
              value={diagnosticNotes}
              onChangeText={setDiagnosticNotes}
              placeholder="Enter doctor's observations, symptoms, diagnosis or recommendations..."
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>PRESCRIPTION</Text>
            <NotesField
              label="Prescription / Medication Notes"
              value={prescriptionNotes}
              onChangeText={setPrescriptionNotes}
              placeholder="Enter prescribed medicines, dosage, frequency and instructions..."
            />
          </View>

          {error ? <Notice>{error}</Notice> : null}
          <PrimaryButton
            label="Continue to health snapshot"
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
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginTop: 10,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 37,
    fontWeight: "800",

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
  row: { flexDirection: "row", gap: 12 },
  sectionLabel: {
    color: palette.textSecondary,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.1,

    fontFamily: fontFamilies.latin.bold,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: palette.overlay,
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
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
    fontWeight: "800",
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
    color: palette.teal,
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
