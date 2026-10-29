import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors } from "@/constants/theme";
import { demoSkipOtp } from "@/lib/demo-mode";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
    setError("pharmacist-otp:sms_verification_is_not_connected_yet_1560c1");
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
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />

          <Text style={styles.kicker}>
            {"pharmacist-otp:otp_verification_8a3557"}
          </Text>

          <Text style={styles.title}>
            {"pharmacist-otp:confirm_their_phone_number_c682e7"}
          </Text>

          <Text style={styles.body}>
            {
              "pharmacist-otp:sms_verification_is_not_connected_yet_no_code_has_been_sent_90e9b8"
            }
          </Text>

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

          {error ? <Notice>{error}</Notice> : null}

          <PrimaryButton
            label="pharmacist-otp:verification_unavailable_8bc328"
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
