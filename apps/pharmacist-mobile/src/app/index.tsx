import {
  EnrollmentScreen,
  Field,
  Header,
  Notice,
  PrimaryButton,
  Progress,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, Fonts, Spacing } from "@/constants/theme";
import {
  medicationCatalog,
  MOCK_OTP,
  mockMember,
  mockPharmacyLogin,
  mockPhoneNumber,
} from "@/data/mock-data";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Step =
  | "login"
  | "home"
  | "lookup"
  | "member"
  | "consent"
  | "otp"
  | "medication"
  | "review"
  | "success"
  | "declined";
type MedicationLine = {
  id: number;
  name: string;
  strength: string;
  form: string;
  quantity: string;
  unit: string;
  frequency: string;
  duration: string;
  instructions: string;
  source: "Prescription" | "OTC";
};
const palette = Colors.light;
const blankMedication = (id: number): MedicationLine => ({
  id,
  name: "",
  strength: "",
  form: "Tablet",
  quantity: "1",
  unit: "strip",
  frequency: "Once daily",
  duration: "7 days",
  instructions: "",
  source: "OTC",
});

export default function HomeScreen() {
  const [step, setStep] = useState<Step>("login");
  const [staffId, setStaffId] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [lines, setLines] = useState<MedicationLine[]>([blankMedication(1)]);
  const [error, setError] = useState("");
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const isKnownMember = useMemo(
    () => phone.replace(/\D/g, "") === mockPhoneNumber.replace(/\D/g, ""),
    [phone],
  );
  const reset = () => {
    setStep("home");
    setStaffId("");
    setPassword("");
    setPhone("");
    setOtp("");
    setLines([blankMedication(1)]);
    setError("");
  };
  const login = () => {
    if (
      staffId !== mockPharmacyLogin.staffId ||
      password !== mockPharmacyLogin.password
    ) {
      setError("Use the demo pharmacy credentials shown below.");
      return;
    }
    setError("");
    setStep("home");
  };
  const lookup = () => {
    if (phone.replace(/\D/g, "").length < 10) {
      setError("Enter a valid 10-digit phone number.");
      return;
    }
    setError("");
    setStep(isKnownMember ? "member" : "consent");
  };
  const sendOtp = () => {
    if (phone.replace(/\D/g, "").length < 10) {
      setError("Enter a valid 10-digit phone number.");
      return;
    }
    setLoading(true);
    setError("");
    /* TODO BACKEND: POST /identity/request-otp and persist a short-lived challenge. */ setTimeout(
      () => {
        setLoading(false);
        setStep("otp");
      },
      350,
    );
  };
  const verifyOtp = () => {
    if (otp.length !== 6) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setLoading(true);
    setError("");
    /* TODO BACKEND: POST /identity/verify-otp and create the patient identity. */ setTimeout(
      () => {
        setLoading(false);
        if (otp === MOCK_OTP) setStep("medication");
        else setError("That code is not correct. Try again.");
      },
      350,
    );
  };
  const updateLine = (id: number, key: keyof MedicationLine, value: string) =>
    setLines((items) =>
      items.map((item) => (item.id === id ? { ...item, [key]: value } : item)),
    );
  const reviewMedication = () => {
    if (
      lines.some(
        (item) =>
          !item.name.trim() || !item.quantity.trim() || !item.duration.trim(),
      )
    ) {
      setError("Add a medicine, quantity, and duration for every row.");
      return;
    }
    setError("");
    setStep("review");
  };
  const saveMedication = () => {
    setError("");
    /* TODO BACKEND: POST /purchases/ledger with storeId, patientId, consent status, and medication lines. Upload prescription files and OCR results through the medication service. */ setStep(
      "success",
    );
  };

  if (step === "login")
    return (
      <Screen>
        <SafeAreaView style={styles.safe}>
          <View style={styles.loginWrap}>
            <Header
              storeName={storeConfig.storeName}
              eyebrow="Pharmacy staff portal"
            />
            <Text style={styles.kicker}>SECURE STAFF ACCESS</Text>
            <Text style={styles.title}>Serve MayaHealth members faster.</Text>
            <Text style={styles.body}>
              Sign in to look up a customer, enroll a new member, and record
              today&apos;s medication.
            </Text>
            <View style={styles.form}>
              <Field
                label="Staff ID"
                value={staffId}
                onChangeText={(v) => {
                  setStaffId(v);
                  setError("");
                }}
                placeholder="maya-pharma-01"
              />
              <Field
                label="Password"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setError("");
                }}
                placeholder="maya2026"
                secureTextEntry
              />
              <View style={styles.demoBox}>
                <Text style={styles.demoTitle}>Demo access</Text>
                <Text style={styles.demo}>
                  Staff ID: {mockPharmacyLogin.staffId}
                </Text>
                <Text style={styles.demo}>
                  Password: {mockPharmacyLogin.password}
                </Text>
              </View>
              {error ? <Notice>{error}</Notice> : null}
              <PrimaryButton label="Sign in to pharmacy" onPress={login} />
            </View>
          </View>
        </SafeAreaView>
      </Screen>
    );
  if (step === "home")
    return (
      <Screen>
        <SafeAreaView style={styles.safe}>
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Ward 7 · Staff portal"
          />
          <View style={styles.homeContent}>
            <View>
              <Text style={styles.kicker}>TODAY&apos;S COUNTER</Text>
              <Text style={styles.title}>
                Find a customer and keep the visit moving.
              </Text>
              <Text style={styles.body}>
                A phone number is all you need. Existing members go straight to
                their profile; new customers can enroll with consent and OTP.
              </Text>
            </View>
            <View style={styles.homeAction}>
              <PrimaryButton
                label="Look up customer"
                onPress={() => {
                  setPhone("");
                  setError("");
                  setStep("lookup");
                }}
              />
              <Text style={styles.helper}>
                Customer details stay visible only to authorized pharmacy staff.
              </Text>
            </View>
          </View>
        </SafeAreaView>
      </Screen>
    );
  if (step === "lookup")
    return (
      <EnrollmentScreen>
        <Header storeName={storeConfig.storeName} eyebrow="Customer lookup" />
        <View style={styles.form}>
          <Text style={styles.kicker}>MEMBER SEARCH</Text>
          <Text style={styles.heading}>
            Enter the customer&apos;s phone number
          </Text>
          <Text style={styles.body}>
            Returning members skip consent and OTP. A new number starts
            enrollment.
          </Text>
          <Field
            label="Phone number"
            value={phone}
            onChangeText={(v) => {
              setPhone(v);
              setError("");
            }}
            placeholder={mockPhoneNumber}
            keyboardType="phone-pad"
          />
          {error ? <Notice>{error}</Notice> : null}
          <PrimaryButton label="Find customer" onPress={lookup} />
          <SecondaryButton
            label="Back to staff home"
            onPress={() => setStep("home")}
          />
        </View>
      </EnrollmentScreen>
    );
  if (step === "member")
    return (
      <EnrollmentScreen>
        <Header
          storeName={storeConfig.storeName}
          eyebrow="Existing MayaHealth member"
        />
        <View style={styles.form}>
          <View style={styles.memberBadge}>
            <Text style={styles.memberBadgeText}>ACTIVE MEMBER</Text>
          </View>
          <Text style={styles.heading}>{mockMember.name}</Text>
          <Text style={styles.body}>
            {phone || mockPhoneNumber} · {mockMember.memberId}
          </Text>
          <View style={styles.card}>
            <Info label="Last visit" value={mockMember.lastVisit} />
            <Info label="Last medication" value={mockMember.lastMedication} />
            <Info label="Consent" value="Active · pharmacy purchases" />
          </View>
          <PrimaryButton
            label="Record today's purchase"
            onPress={() => {
              setLines([blankMedication(1)]);
              setStep("medication");
            }}
          />
          <SecondaryButton
            label="Search another number"
            onPress={() => setStep("lookup")}
          />
        </View>
      </EnrollmentScreen>
    );
  if (step === "consent")
    return (
      <Screen>
        <SafeAreaView style={styles.safe}>
          <Header
            storeName={storeConfig.storeName}
            eyebrow="New MayaHealth enrollment"
          />
          <Progress step={1} />
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={styles.kicker}>CUSTOMER CONSENT</Text>
            <Text style={styles.heading}>
              Would you like us to remember this visit?
            </Text>
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Faster visits next time</Text>
              <Text style={styles.body}>
                We&apos;ll securely associate this phone number with MayaHealth
                and this pharmacy so purchase history can support faster service
                and member pricing.
              </Text>
              <Text style={styles.nepali}>
                अर्को पटक छिटो सेवा पाउन यो फोन नम्बर MayaHealth र यो
                फार्मेसीसँग सुरक्षित रूपमा जोड्ने?
              </Text>
              <Pressable onPress={() => setDetailsVisible(true)}>
                <Text style={styles.link}>See what this means →</Text>
              </Pressable>
            </View>
            {error ? <Notice>{error}</Notice> : null}
            <PrimaryButton label="Yes, sign me up" onPress={sendOtp} />
            <SecondaryButton
              label="Not now"
              onPress={() => setStep("declined")}
            />
          </ScrollView>
          <ConsentModal
            visible={detailsVisible}
            onClose={() => setDetailsVisible(false)}
          />
        </SafeAreaView>
      </Screen>
    );
  if (step === "otp")
    return (
      <EnrollmentScreen>
        <Header
          storeName={storeConfig.storeName}
          eyebrow="New member enrollment"
        />
        <Progress step={2} />
        <View style={styles.form}>
          <Text style={styles.kicker}>OTP VERIFICATION</Text>
          <Text style={styles.heading}>Verify the customer&apos;s phone</Text>
          <Text style={styles.body}>
            Code sent to <Text style={styles.strong}>{phone}</Text>
          </Text>
          <Field
            label="6-digit verification code"
            value={otp}
            onChangeText={(v) => {
              setOtp(v.replace(/\D/g, ""));
              setError("");
            }}
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={6}
          />
          {error ? <Notice>{error}</Notice> : null}
          <Text style={styles.demo}>
            Development only · Demo OTP: {MOCK_OTP}
          </Text>
          <PrimaryButton
            label={loading ? "Verifying…" : "Verify and continue"}
            onPress={verifyOtp}
            disabled={loading}
          />
          <SecondaryButton label="Resend OTP" onPress={sendOtp} />
        </View>
      </EnrollmentScreen>
    );
  if (step === "medication")
    return (
      <MedicationView
        lines={lines}
        error={error}
        onUpdate={updateLine}
        onAdd={() =>
          setLines((items) => [...items, blankMedication(Date.now())])
        }
        onRemove={(id) =>
          setLines((items) =>
            items.length > 1 ? items.filter((item) => item.id !== id) : items,
          )
        }
        onReview={reviewMedication}
        onBack={() => setStep(isKnownMember ? "member" : "otp")}
      />
    );
  if (step === "review")
    return (
      <ReviewView
        lines={lines}
        onConfirm={saveMedication}
        onBack={() => setStep("medication")}
      />
    );
  if (step === "declined")
    return (
      <EnrollmentScreen>
        <View style={styles.center}>
          <Text style={styles.statusIcon}>—</Text>
          <Text style={styles.heading}>No problem</Text>
          <Text style={[styles.body, styles.centerText]}>
            Nothing was saved. The customer can be offered enrollment again on a
            future visit.
          </Text>
          <PrimaryButton label="Return to staff home" onPress={reset} />
        </View>
      </EnrollmentScreen>
    );
  return (
    <EnrollmentScreen>
      <View style={styles.center}>
        <Text style={styles.statusIcon}>✓</Text>
        <Text style={styles.heading}>Purchase saved</Text>
        <Text style={[styles.body, styles.centerText]}>
          The visit was added to {mockMember.name}&apos;s MayaHealth record for{" "}
          {storeConfig.storeName}.
        </Text>
        <View style={styles.successCard}>
          <Info label="Customer" value={mockMember.name} />
          <Info
            label="Medicines"
            value={`${lines.length} item${lines.length === 1 ? "" : "s"}`}
          />
          <Info label="Status" value="Ready for WhatsApp confirmation" />
        </View>
        <PrimaryButton label="Start next customer" onPress={reset} />
      </View>
    </EnrollmentScreen>
  );
}

function MedicationView({
  lines,
  error,
  onUpdate,
  onAdd,
  onRemove,
  onReview,
  onBack,
}: {
  lines: MedicationLine[];
  error: string;
  onUpdate: (id: number, key: keyof MedicationLine, value: string) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
  onReview: () => void;
  onBack: () => void;
}) {
  return (
    <EnrollmentScreen>
      <Header storeName={storeConfig.storeName} eyebrow="Record medication" />
      <Progress step={3} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>PURCHASE LEDGER</Text>
        <Text style={styles.heading}>Manage today&apos;s medicines</Text>
        <Text style={styles.body}>
          Add every medicine the customer received. Include how much, how often,
          and for how long.
        </Text>
        <View style={styles.scanCard}>
          <View style={styles.scanIcon}>
            <Text style={styles.scanIconText}>⌁</Text>
          </View>
          <View style={styles.scanCopy}>
            <Text style={styles.cardHeading}>Scan prescription</Text>
            <Text style={styles.bodySmall}>
              Mock upload area for prescription image and AI extraction.
            </Text>
          </View>
          <SecondaryButton
            label="Upload"
            onPress={() => {
              /* TODO BACKEND: open camera/file picker, upload image, then call OCR/AI medication extraction. */ onAdd();
            }}
          />
        </View>
        {lines.map((line, index) => (
          <MedicationCard
            key={line.id}
            line={line}
            index={index}
            onUpdate={onUpdate}
            onRemove={onRemove}
          />
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={onAdd}
          style={styles.addRow}
        >
          <Text style={styles.addRowText}>+ Add another medicine</Text>
        </Pressable>
        {error ? <Notice>{error}</Notice> : null}
        <PrimaryButton label="Review and save purchase" onPress={onReview} />
        <SecondaryButton label="Back" onPress={onBack} />
      </ScrollView>
    </EnrollmentScreen>
  );
}
function MedicationCard({
  line,
  index,
  onUpdate,
  onRemove,
}: {
  line: MedicationLine;
  index: number;
  onUpdate: (id: number, key: keyof MedicationLine, value: string) => void;
  onRemove: (id: number) => void;
}) {
  return (
    <View style={styles.medCard}>
      <View style={styles.medHeader}>
        <Text style={styles.medTitle}>Medicine {index + 1}</Text>
        <Pressable onPress={() => onRemove(line.id)}>
          <Text style={styles.removeText}>Remove</Text>
        </Pressable>
      </View>
      <View style={styles.quickChoices}>
        {medicationCatalog.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => {
              onUpdate(line.id, "name", item.name);
              onUpdate(line.id, "strength", item.strength);
              onUpdate(line.id, "form", item.form);
            }}
            style={[
              styles.choice,
              line.name === item.name && styles.choiceSelected,
            ]}
          >
            <Text style={styles.choiceText}>{item.name}</Text>
          </Pressable>
        ))}
      </View>
      <Field
        label="Medicine name"
        value={line.name}
        onChangeText={(v) => onUpdate(line.id, "name", v)}
        placeholder="e.g. Metformin"
      />
      <View style={styles.twoCol}>
        <View style={styles.col}>
          <Field
            label="Strength"
            value={line.strength}
            onChangeText={(v) => onUpdate(line.id, "strength", v)}
            placeholder="500 mg"
          />
        </View>
        <View style={styles.col}>
          <Field
            label="Form"
            value={line.form}
            onChangeText={(v) => onUpdate(line.id, "form", v)}
            placeholder="Tablet"
          />
        </View>
      </View>
      <View style={styles.twoCol}>
        <View style={styles.col}>
          <Field
            label="How many?"
            value={line.quantity}
            onChangeText={(v) => onUpdate(line.id, "quantity", v)}
            keyboardType="number-pad"
            placeholder="1"
          />
        </View>
        <View style={styles.col}>
          <Field
            label="Unit"
            value={line.unit}
            onChangeText={(v) => onUpdate(line.id, "unit", v)}
            placeholder="strip / bottle"
          />
        </View>
      </View>
      <View style={styles.twoCol}>
        <View style={styles.col}>
          <Field
            label="How often?"
            value={line.frequency}
            onChangeText={(v) => onUpdate(line.id, "frequency", v)}
            placeholder="Once daily"
          />
        </View>
        <View style={styles.col}>
          <Field
            label="For how long?"
            value={line.duration}
            onChangeText={(v) => onUpdate(line.id, "duration", v)}
            placeholder="7 days"
          />
        </View>
      </View>
      <Field
        label="Instructions (optional)"
        value={line.instructions}
        onChangeText={(v) => onUpdate(line.id, "instructions", v)}
        placeholder="After food"
      />
      <View style={styles.sourceRow}>
        <Text style={styles.medLabel}>Purchase type</Text>
        <View style={styles.sourceOptions}>
          {(["OTC", "Prescription"] as const).map((source) => (
            <Pressable
              key={source}
              onPress={() => onUpdate(line.id, "source", source)}
              style={[
                styles.sourceChip,
                line.source === source && styles.sourceSelected,
              ]}
            >
              <Text style={styles.sourceText}>{source}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}
function ReviewView({
  lines,
  onConfirm,
  onBack,
}: {
  lines: MedicationLine[];
  onConfirm: () => void;
  onBack: () => void;
}) {
  return (
    <EnrollmentScreen>
      <Header storeName={storeConfig.storeName} eyebrow="Review purchase" />
      <Progress step={4} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>FINAL CHECK</Text>
        <Text style={styles.heading}>Confirm what was purchased</Text>
        <Text style={styles.body}>
          Review the details before saving this pharmacy visit.
        </Text>
        {lines.map((line, index) => (
          <View key={line.id} style={styles.reviewCard}>
            <Text style={styles.medTitle}>
              {index + 1}. {line.name} {line.strength}
            </Text>
            <Text style={styles.bodySmall}>
              {line.form} · {line.quantity} {line.unit} · {line.frequency} ·{" "}
              {line.duration}
            </Text>
            <Text style={styles.bodySmall}>
              {line.source}
              {line.instructions ? ` · ${line.instructions}` : ""}
            </Text>
          </View>
        ))}
        <PrimaryButton label="Confirm & save purchase" onPress={onConfirm} />
        <SecondaryButton label="Edit medicines" onPress={onBack} />
      </ScrollView>
    </EnrollmentScreen>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}
function ConsentModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modal}>
          <Text style={styles.heading}>What the customer is agreeing to</Text>
          <Text style={styles.body}>
            The customer allows this pharmacy to associate their phone number
            with MayaHealth and eligible purchase information. They can withdraw
            consent later or reply STOP to future messages.
          </Text>
          <PrimaryButton label="Close" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, width: "100%", maxWidth: 840, alignSelf: "center" },
  loginWrap: {
    flex: 1,
    justifyContent: "center",
    gap: Spacing.four,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  scroll: { gap: Spacing.three, paddingBottom: Spacing.five },
  homeContent: {
    flex: 1,
    justifyContent: "space-between",
    paddingVertical: Spacing.six,
  },
  homeAction: { gap: Spacing.three },
  form: {
    gap: Spacing.three,
    maxWidth: 620,
    width: "100%",
    alignSelf: "center",
    paddingTop: Spacing.four,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.three,
    maxWidth: 620,
    width: "100%",
    alignSelf: "center",
  },
  centerText: { textAlign: "center" },
  kicker: {
    color: "#0E7490",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  title: {
    color: palette.text,
    fontFamily: Fonts.sans,
    fontSize: 40,
    lineHeight: 48,
    fontWeight: "800",
    maxWidth: 700,
    marginTop: Spacing.two,
  },
  heading: {
    color: palette.text,
    fontFamily: Fonts.sans,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "800",
  },
  body: { color: palette.textSecondary, fontSize: 17, lineHeight: 27 },
  bodySmall: { color: palette.textSecondary, fontSize: 14, lineHeight: 21 },
  helper: { color: palette.textSecondary, fontSize: 14, textAlign: "center" },
  card: {
    backgroundColor: "#F8FAFC",
    borderRadius: 18,
    padding: Spacing.four,
    gap: Spacing.three,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardHeading: { color: palette.text, fontSize: 19, fontWeight: "800" },
  nepali: { color: "#475569", fontSize: 17, lineHeight: 28 },
  link: { color: "#0E7490", fontSize: 16, fontWeight: "800" },
  strong: { color: palette.text, fontWeight: "700" },
  demoBox: {
    gap: 4,
    backgroundColor: "#FFFBEB",
    borderColor: "#FDE68A",
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
  },
  demoTitle: { color: "#92400E", fontWeight: "800" },
  demo: { color: "#92400E", fontSize: 13 },
  statusIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#CCFBF1",
    color: "#0F766E",
    fontSize: 38,
    lineHeight: 62,
    textAlign: "center",
    fontWeight: "800",
  },
  successCard: {
    alignSelf: "stretch",
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  info: { gap: 4 },
  infoLabel: { color: palette.textSecondary, fontSize: 13, fontWeight: "700" },
  infoValue: { color: palette.text, fontSize: 17, fontWeight: "700" },
  memberBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: "#CCFBF1",
    borderRadius: 99,
  },
  memberBadgeText: {
    color: "#0F766E",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  scanCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 16,
    backgroundColor: "#ECFEFF",
    borderWidth: 1,
    borderColor: "#A5F3FC",
  },
  scanIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#0E7490",
    justifyContent: "center",
    alignItems: "center",
  },
  scanIconText: { color: "#FFFFFF", fontSize: 26 },
  scanCopy: { flex: 1, gap: 4 },
  medCard: {
    padding: Spacing.three,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    gap: Spacing.three,
  },
  medHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  medTitle: { color: palette.text, fontSize: 18, fontWeight: "800" },
  medLabel: { color: palette.text, fontSize: 15, fontWeight: "700" },
  removeText: { color: "#B91C1C", fontSize: 14, fontWeight: "700" },
  quickChoices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  choiceSelected: { backgroundColor: "#CCFBF1", borderColor: "#0E7490" },
  choiceText: { color: palette.text, fontSize: 13, fontWeight: "700" },
  twoCol: { flexDirection: "row", gap: Spacing.two },
  col: { flex: 1 },
  sourceRow: { gap: Spacing.two },
  sourceOptions: { flexDirection: "row", gap: 8 },
  sourceChip: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  sourceSelected: { backgroundColor: "#E0F2FE", borderColor: "#0E7490" },
  sourceText: { color: palette.text, fontWeight: "700" },
  addRow: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#0E7490",
    alignItems: "center",
    justifyContent: "center",
  },
  addRowText: { color: "#0E7490", fontSize: 16, fontWeight: "800" },
  reviewCard: {
    gap: 6,
    padding: Spacing.three,
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "flex-end",
  },
  modal: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: Spacing.five,
    gap: Spacing.three,
  },
});
