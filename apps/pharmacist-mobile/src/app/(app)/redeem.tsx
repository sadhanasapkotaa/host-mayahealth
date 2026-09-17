import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors } from "@/constants/theme";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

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
      setMessage("Enter a valid customer phone number.");
      return;
    }
    setMessage("Customer verification is ready for the existing OTP service.");
    setVerified(true);
  };

  const redeem = () => {
    const amount = Number(points);
    const billAmount = Number(bill);
    if (!Number.isInteger(amount) || amount < 100 || amount % 100 !== 0) {
      setMessage("Enter points in 100-point increments, starting at 100.");
      return;
    }
    if (billAmount > 0 && amount > billAmount * 0.5) {
      setMessage("Redemption can cover up to 50% of the bill.");
      return;
    }
    setMessage(
      "Redemption is ready to submit when the redemption API is connected.",
    );
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Header
          storeName={storeConfig.storeName}
          eyebrow="Pharmacist workspace"
        />
        <Text style={styles.back} onPress={() => router.back()}>
          ← Back
        </Text>
        <Text style={styles.kicker}>REDEEM POINTS</Text>
        <Text style={styles.title}>Apply points to a customer bill.</Text>
        <Text style={styles.body}>
          Verify the customer first. 100 points equals NPR 100, with a maximum
          of 50% of the bill.
        </Text>
        <View style={styles.card}>
          <Field
            label="Customer phone number"
            value={phone}
            onChangeText={setPhone}
            placeholder="+977 9800000000"
            keyboardType="phone-pad"
          />
          <PrimaryButton
            label="Verify customer"
            onPress={verifyCustomer}
            disabled={verified}
          />
          {verified ? (
            <Text style={styles.verified}>Customer verified</Text>
          ) : null}
        </View>
        {verified ? (
          <View style={styles.card}>
            <Text style={styles.balance}>Available balance</Text>
            <Text style={styles.balanceValue}>
              Backend balance will appear here
            </Text>
            <Field
              label="Bill total (NPR)"
              value={bill}
              onChangeText={setBill}
              placeholder="1000"
              keyboardType="number-pad"
            />
            <Field
              label="Points to redeem"
              value={points}
              onChangeText={setPoints}
              placeholder="100"
              keyboardType="number-pad"
            />
            <PrimaryButton label="Confirm redemption" onPress={redeem} />
          </View>
        ) : null}
        {message ? <Notice>{message}</Notice> : null}
        <SecondaryButton
          label="Return home"
          onPress={() => router.replace("/(app)")}
        />
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { paddingBottom: 40, gap: 16 },
  back: { color: "#087F78", fontSize: 18, fontWeight: "700", marginTop: 4 },
  kicker: {
    color: palette.textSecondary,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginTop: 10,
  },
  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 37,
    fontWeight: "800",
  },
  body: { color: palette.textSecondary, fontSize: 16, lineHeight: 24 },
  card: {
    gap: 16,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D8E8EC",
  },
  verified: { color: "#087F78", fontWeight: "800" },
  balance: { color: palette.textSecondary, fontSize: 15, fontWeight: "700" },
  balanceValue: { color: palette.text, fontSize: 18, fontWeight: "800" },
});
