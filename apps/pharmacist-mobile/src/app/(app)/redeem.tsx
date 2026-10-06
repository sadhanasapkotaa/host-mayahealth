import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

export default function RedeemScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [bill, setBill] = useState("");
  const [points, setPoints] = useState("");
  const [message, setMessage] = useState("");
  const [verified, setVerified] = useState(false);

  const verifyCustomer = () => {
    if (phone.replace(/\D/g, "").length < 7) {
      setMessage(
        "pharmacist-redeem:enter_a_valid_customer_phone_number_cd36c5",
      );
      return;
    }
    setMessage(
      "pharmacist-redeem:customer_verification_is_ready_for_the_existing_otp_service_88e405",
    );
    setVerified(true);
  };

  const redeem = () => {
    const amount = Number(points);
    const billAmount = Number(bill);
    if (!Number.isInteger(amount) || amount < 100 || amount % 100 !== 0) {
      setMessage(
        "pharmacist-redeem:enter_points_in_100_point_increments_starting_at_100_3b318d",
      );
      return;
    }
    if (billAmount > 0 && amount > billAmount * 0.5) {
      setMessage(
        "pharmacist-redeem:redemption_can_cover_up_to_50_of_the_bill_69751e",
      );
      return;
    }
    setMessage(
      "pharmacist-redeem:redemption_is_ready_to_submit_when_the_redemption_api_is_connecte_c970d5",
    );
  };

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Header onBack={() => router.back()} />
          <Text style={styles.kicker}>
            {"pharmacist-redeem:redeem_points_408790"}
          </Text>
          <Text style={styles.title}>
            {"pharmacist-redeem:apply_points_to_a_customer_bill_cadf3b"}
          </Text>
          <Text style={styles.body}>
            {
              "pharmacist-redeem:verify_the_customer_first_100_points_equals_npr_100_with_a_maximu_ccff22"
            }
          </Text>
          <View style={styles.card}>
            <Field
              label="pharmacist-redeem:customer_phone_number_e898bb"
              value={phone}
              onChangeText={setPhone}
              placeholder="+977 9800000000"
              keyboardType="phone-pad"
              onLightSurface
            />
            <PrimaryButton
              label="pharmacist-redeem:verify_customer_f3c2c0"
              onPress={verifyCustomer}
              disabled={verified}
            />
            {verified ? (
              <Text style={styles.verified}>
                {"pharmacist-redeem:customer_verified_60dc6d"}
              </Text>
            ) : null}
          </View>
          {verified ? (
            <View style={styles.card}>
              <Text style={styles.balance}>
                {"pharmacist-redeem:available_balance_adba40"}
              </Text>
              <Text style={styles.balanceValue}>
                {"pharmacist-redeem:backend_balance_will_appear_here_af1c1f"}
              </Text>
              <Field
                label="pharmacist-redeem:bill_total_npr_39dd42"
                value={bill}
                onChangeText={setBill}
                placeholder="1000"
                keyboardType="number-pad"
                onLightSurface
              />
              <Field
                label="pharmacist-redeem:points_to_redeem_134b22"
                value={points}
                onChangeText={setPoints}
                placeholder="100"
                keyboardType="number-pad"
                onLightSurface
              />
              <PrimaryButton
                label="pharmacist-redeem:confirm_redemption_5283f2"
                onPress={redeem}
              />
            </View>
          ) : null}
          {message ? <Notice>{message}</Notice> : null}
        </ScrollView>
      </SafeAreaView>
    </Screen>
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
  verified: {
    color: palette.success,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  balance: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  balanceValue: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
});
