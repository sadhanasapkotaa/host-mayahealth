import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors, Spacing } from "@/constants/theme";
import { demoSkipOtp } from "@/lib/demo-mode";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { SafeAreaView, ScrollView, StyleSheet } from "react-native";

const palette = Colors.light;

export default function OtpScreen() {
  const router = useRouter();
  const { phone, memberId, customerName } = useLocalSearchParams<{
    phone?: string;
    memberId?: string;
    customerName?: string;
  }>();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const verify = () => {
    setError("SMS verification is not connected yet.");
  };

  if (demoSkipOtp)
    return (
      <Redirect
        href={{
          pathname: "/(app)/enrollment-vitals",
          params: {
            phone: phone ?? "",
            memberId: memberId ?? "",
            customerName: customerName ?? "",
            customerType: "demo",
          },
        }}
      />
    );

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />

          <Text style={styles.kicker}>OTP VERIFICATION</Text>

          <Text style={styles.title}>Confirm their phone number.</Text>

          <Text style={styles.body}>
            SMS verification is not connected yet. No code has been sent.
          </Text>

          <Field
            label="Verification code"
            value={code}
            onChangeText={(value) => {
              setCode(value.replace(/\D/g, ""));
              setError("");
            }}
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={6}
          />

          {error ? <Notice>{error}</Notice> : null}

          <PrimaryButton
            label="Verification unavailable"
            onPress={verify}
            disabled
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
    gap: Spacing.two,
  },

  kicker: {
    color: palette.textOnNavy,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 22,

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",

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
