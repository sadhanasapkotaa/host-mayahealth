import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors } from "@/constants/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";

const palette = Colors.light;

export default function HealthCheckScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    memberId?: string;
    customerName?: string;
    phone?: string;
  }>();

  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [pulse, setPulse] = useState("");
  const [sugar, setSugar] = useState("");
  const [spo2, setSpo2] = useState("");
  const [weight, setWeight] = useState("");
  const [error, setError] = useState("");

  const continueToSnapshot = () => {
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
        systolic,
        diastolic,
        pulse,
        sugar,
        spo2,
        weight,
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
            eyebrow="Pharmacist workspace"
          />

          <Text style={styles.back} onPress={() => router.back()}>
            ← Back
          </Text>

          <Text style={styles.kicker}>HEALTH CHECK</Text>

          <Text style={styles.title}>
            Complete today&apos;s basic screening.
          </Text>

          <Text style={styles.body}>
            Record the customer&apos;s measurements before starting the
            purchase.
          </Text>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Blood pressure</Text>

            <View style={styles.row}>
              <Field
                label="Systolic"
                value={systolic}
                onChangeText={setSystolic}
                placeholder="120"
                keyboardType="number-pad"
              />

              <Field
                label="Diastolic"
                value={diastolic}
                onChangeText={setDiastolic}
                placeholder="80"
                keyboardType="number-pad"
              />
            </View>

            <Field
              label="Pulse (bpm)"
              value={pulse}
              onChangeText={setPulse}
              placeholder="72"
              keyboardType="number-pad"
            />

            <Field
              label="Random blood sugar (mg/dL)"
              value={sugar}
              onChangeText={setSugar}
              placeholder="94"
              keyboardType="number-pad"
            />

            <Field
              label="SpO2 (%)"
              value={spo2}
              onChangeText={setSpo2}
              placeholder="98"
              keyboardType="number-pad"
            />

            <Field
              label="Weight (kg)"
              value={weight}
              onChangeText={setWeight}
              placeholder="78"
              keyboardType="number-pad"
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

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  content: {
    paddingBottom: 40,
    gap: 16,
  },

  back: {
    color: "#087F78",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 4,
  },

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

  body: {
    color: palette.textSecondary,
    fontSize: 16,
    lineHeight: 24,
  },

  card: {
    gap: 16,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D8E8EC",
  },

  row: {
    flexDirection: "row",
    gap: 12,
  },

  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
  },
});
