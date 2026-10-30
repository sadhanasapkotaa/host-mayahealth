import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  SecondaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors } from "@/constants/theme";
import { enrollmentStore, clearEnrollment } from "@/lib/enrollment-store";
import { enrollmentError, sendEnrollmentCode } from "@/lib/enrollment-client";
import type {
  EnrollmentOtpVerify,
  EnrollmentVerification,
} from "@mayahealth/types/pharmacist";
import { apiClient } from "@/lib/api-client";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

export default function OtpScreen() {
  const router = useRouter();
  const flow = enrollmentStore();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
  const submitting = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  const remaining = Math.max(0, Math.ceil((flow.resendAt - now) / 1000));
  const expired = now >= flow.codeExpiresAt;
  async function verify() {
    if (submitting.current) return;
    if (expired) {
      setError("common:otp_expired");
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError("common:otp_invalid_format");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const payload: EnrollmentOtpVerify = {
        phone: flow.phone,
        requestId: flow.requestId!,
        consentAccepted: true,
        otp: code,
      };
      const result = await apiClient.request<EnrollmentVerification>(
        "/members/enrollment/otp/verify",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );
      if (
        !active.current ||
        enrollmentStore.getState().requestId !== flow.requestId
      )
        return;
      enrollmentStore.setState({
        proof: result.verificationProof,
        proofExpiresAt: Date.now() + result.expiresIn * 1000,
      });
      router.replace("/(app)/enrollment-vitals");
    } catch (cause) {
      if (
        active.current &&
        enrollmentStore.getState().requestId === flow.requestId
      )
        setError(enrollmentError(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  async function resend() {
    if (submitting.current || remaining > 0) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setCode("");
    try {
      await sendEnrollmentCode();
    } catch (cause) {
      if (
        active.current &&
        enrollmentStore.getState().requestId === flow.requestId
      )
        setError(enrollmentError(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  if (!flow.requestId) return <Redirect href="/(app)/lookup" />;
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
              router.replace("/(app)/lookup");
            }}
          />

          <Text style={styles.kicker}>
            {"pharmacist-otp:otp_verification_8a3557"}
          </Text>

          <Text style={styles.title}>
            {"pharmacist-otp:confirm_their_phone_number_c682e7"}
          </Text>

          <Text style={styles.body}>{"common:otp_check_sms"}</Text>

          <Text style={styles.body}>{flow.phone}</Text>
          <Field
            label="pharmacist-otp:verification_code_80f2f2"
            value={code}
            onChangeText={(value) => {
              setCode(value.replace(/\D/g, ""));
              setError("");
            }}
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={6}
          />

          {expired ? <Notice>{"common:otp_expired"}</Notice> : null}
          {error ? <Notice>{error}</Notice> : null}
          {remaining > 0 ? (
            <Notice>
              {uiMessage("common:otp_resend_in", { seconds: remaining })}
            </Notice>
          ) : null}
          <SecondaryButton
            label="common:otp_resend"
            onPress={resend}
            disabled={busy || remaining > 0}
          />

          <PrimaryButton
            label="common:otp_verify"
            onPress={verify}
            loading={busy}
            disabled={busy || expired}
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
    letterSpacing: 1,
    marginTop: 22,

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  body: {
    color: palette.textOnNavy,
    opacity: 0.82,
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 12,

    fontFamily: fontFamilies.latin.regular,
  },
});
