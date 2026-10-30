import { message as uiMessage } from "@mayahealth/i18n/core";
import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Header,
  PrimaryButton,
  Notice,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import {
  beginEnrollment,
  clearEnrollment,
  enrollmentStore,
} from "@/lib/enrollment-store";
import { enrollmentError, sendEnrollmentCode } from "@/lib/enrollment-client";
import { normalizePhone } from "@mayahealth/types/phone";
import { useCallback, useEffect, useRef, useState } from "react";
import { MaterialCommunityIcons } from "@/components/icon";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

export default function ConsentScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{
    phone?: string;
    memberId?: string;
    customerName?: string;
  }>();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const resendAt = enrollmentStore((state) => state.resendAt);
  const [now, setNow] = useState(() => Date.now());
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
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  const remaining = Math.max(0, Math.ceil((resendAt - now) / 1000));
  async function agree() {
    if (busy || remaining) return;
    const normalized = normalizePhone(phone);
    if (!normalized) {
      setError("common:otp_invalid_phone");
      return;
    }
    const flow = beginEnrollment(normalized);
    setBusy(true);
    setError("");
    try {
      const sent = await sendEnrollmentCode();
      if (
        active.current &&
        sent &&
        enrollmentStore.getState().requestId === flow.requestId
      )
        router.push("/(app)/otp");
    } catch (cause) {
      if (
        active.current &&
        enrollmentStore.getState().requestId === flow.requestId
      )
        setError(enrollmentError(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header
            onBack={() => {
              clearEnrollment();
              router.back();
            }}
          />
          <View style={styles.customerPill}>
            <MaterialCommunityIcons
              name="account"
              size={21}
              color={palette.header}
            />
            <Text style={styles.customerPillText}>
              {"pharmacist-consent:customer_view_6bb2c3"}
            </Text>
          </View>
          <Text style={styles.title}>
            {uiMessage(
              "pharmacist-consent:your_health_information_valuein_one_place_92f063",
              { v0: `\n` },
            )}
          </Text>

          <Text style={styles.body}>
            {uiMessage(
              "pharmacist-consent:mayahealth_helps_you_keep_track_of_yourvaluehealth_records_and_me_c76864",
              { v0: `\n` },
            )}
          </Text>

          <View style={styles.benefits}>
            <Benefit
              icon="clipboard-text"
              title="pharmacist-consent:your_medical_records_b4f946"
              text="pharmacist-consent:access_your_hospital_visits_test_results_and_medical_history_ebd66b"
            />

            <Benefit
              icon="pill"
              title="pharmacist-consent:your_medications_1bd979"
              text="pharmacist-consent:keep_track_of_your_current_and_past_medicines_3a92c8"
            />

            <Benefit
              icon="shield-plus"
              title="pharmacist-consent:better_care_90f989"
              text="pharmacist-consent:helps_you_and_your_doctor_make_informed_decisions_36a2da"
            />

            <Benefit
              icon="lock"
              title="pharmacist-consent:your_control_46f92e"
              text="pharmacist-consent:you_decide_what_information_to_share_and_who_can_see_it_b83fed"
            />
          </View>

          <View style={styles.divider} />

          <Text style={styles.question}>
            {"pharmacist-consent:would_you_like_to_continue_9dd087"}
          </Text>

          {error ? <Notice>{error}</Notice> : null}
          {remaining > 0 ? (
            <Notice>
              {uiMessage("common:otp_resend_in", { seconds: remaining })}
            </Notice>
          ) : null}
          <PrimaryButton
            label="pharmacist-consent:yes_i_agree_1bb521"
            onPress={agree}
            loading={busy}
            disabled={busy || remaining > 0}
          />

          <SecondaryButton
            label="pharmacist-consent:not_now_e45714"
            onPress={() => {
              clearEnrollment();
              router.replace("/(app)");
            }}
          />
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

function Benefit({
  icon,
  title,
  text,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  text: string;
}) {
  return (
    <View style={styles.benefit}>
      <View style={styles.benefitIcon}>
        <MaterialCommunityIcons name={icon} size={29} color={palette.accent} />
      </View>

      <View style={styles.benefitCopy}>
        <Text style={styles.benefitTitle}>{title}</Text>
        <Text style={styles.benefitText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  content: {
    paddingBottom: 38,
    gap: 16,
  },

  customerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: radius.card,
    backgroundColor: palette.surface,
  },

  customerPillText: {
    color: palette.success,
    fontSize: 14,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 39,
    fontWeight: "700",
    marginTop: 1,

    fontFamily: fontFamilies.latin.bold,
  },

  body: {
    color: palette.textOnNavy,
    fontSize: 16,
    lineHeight: 24,

    fontFamily: fontFamilies.latin.regular,
  },

  benefits: {
    gap: 11,
    marginTop: 3,
  },

  benefit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    padding: 16,
    borderRadius: 16,
    backgroundColor: palette.surface,
  },

  benefitIcon: {
    width: 54,
    height: 54,
    flexShrink: 0,
    borderRadius: 27,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  benefitCopy: {
    flex: 1,
    gap: 3,
  },

  benefitTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  benefitText: {
    color: palette.textSecondary,
    fontSize: 14,
    lineHeight: 21,

    fontFamily: fontFamilies.latin.regular,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: 16,
    backgroundColor: palette.surface,
  },

  infoText: {
    color: palette.header,
    fontSize: 15,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  divider: {
    height: 1,
    backgroundColor: palette.borderSubtle,
    marginTop: 2,
  },

  question: {
    color: palette.textOnNavy,
    fontSize: 26,
    fontWeight: "700",
    marginTop: 2,

    fontFamily: fontFamilies.latin.bold,
  },

  bottomWave: {
    height: 30,
    marginHorizontal: -20,
    backgroundColor: palette.successSoft,
    borderTopLeftRadius: 90,
    borderTopRightRadius: 35,
  },
});
