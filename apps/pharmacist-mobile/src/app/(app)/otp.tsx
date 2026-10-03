import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, Spacing } from "@/constants/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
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
    if (code.trim().length !== 6) {
      setError("Enter the 6-digit code the customer received.");
      return;
    }

    router.replace({
      pathname: "/(app)/service-select",
      params: {
        phone: phone ?? "",
        memberId: memberId ?? "",
        customerName: customerName ?? "",
        customerType: "verified",
      },
    });
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header
            storeName={storeConfig.storeName}
            eyebrow="Verify customer"
            onBack={() => router.back()}
          />

          <Text style={styles.kicker}>OTP VERIFICATION</Text>

          <Text style={styles.title}>Confirm their phone number.</Text>

          <Text style={styles.body}>
            A six-digit code has been sent by SMS. Ask the customer to read it
            to you.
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

          <PrimaryButton label="Verify and continue" onPress={verify} />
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
