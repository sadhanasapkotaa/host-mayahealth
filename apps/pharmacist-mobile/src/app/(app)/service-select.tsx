import { message as uiMessage } from "@mayahealth/i18n/core";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { Header, Notice, Screen } from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { MaterialCommunityIcons } from "@/components/icon";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const palette = Colors.light;

type ServiceCardProps = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  description: string;
  onPress: () => void;
};

function ServiceCard({ icon, title, description, onPress }: ServiceCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.serviceCard, pressed && styles.pressed]}
    >
      <View style={styles.iconWrap}>
        <MaterialCommunityIcons name={icon} size={34} color={palette.header} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.serviceTitle}>{title}</Text>
        <Text style={styles.serviceDescription}>{description}</Text>
      </View>
      <MaterialCommunityIcons
        name="chevron-right"
        size={30}
        color={palette.header}
      />
    </Pressable>
  );
}

export default function ServiceSelectScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    memberId?: string;
    customerName?: string;
    phone?: string;
    customerType?: string;
  }>();

  const serviceParams = {
    customerType: params.customerType ?? "existing",
    memberId: params.memberId ?? "",
    customerName: params.customerName ?? "",
    phone: params.phone ?? "",
  };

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
            {"pharmacist-service-select:customer_visit_01bf2d"}
          </Text>
          <Text style={styles.title}>
            {"pharmacist-service-select:what_would_you_like_to_do_7b5260"}
          </Text>
          {params.customerType === "demo" && (
            <Notice>
              {
                "pharmacist-service-select:demo_enrollment_phone_number_not_verified_b8b736"
              }
            </Notice>
          )}
          {params.customerName ? (
            <Text style={styles.customer}>
              {uiMessage("pharmacist-service-select:for_value_5f94c8", {
                v0: params.customerName,
              })}
            </Text>
          ) : null}
          <View style={styles.cards}>
            <ServiceCard
              icon="heart-pulse"
              title="pharmacist-service-select:health_check_132e2f"
              description="pharmacist-service-select:check_health_and_vital_measurements_11e374"
              onPress={() =>
                router.push({
                  pathname: "/(app)/health-check",
                  params: serviceParams,
                })
              }
            />
            <ServiceCard
              icon="pill"
              title="pharmacist-service-select:record_medicines_a6cd97"
              description="pharmacist-service-select:record_a_prescription_and_purchase_b4e713"
              onPress={() =>
                router.push({
                  pathname: "/(app)/purchase",
                  params: serviceParams,
                })
              }
            />
          </View>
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
  customer: {
    color: palette.textOnNavy,
    opacity: 0.82,
    fontSize: 17,
    fontFamily: fontFamilies.latin.regular,
  },
  cards: { gap: 16, marginTop: 12 },
  serviceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 20,
    borderRadius: radius.xl,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  pressed: { opacity: 0.75 },
  iconWrap: {
    width: 62,
    height: 62,
    flexShrink: 0,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.accentSoft,
  },
  copy: { flex: 1, gap: 5 },
  serviceTitle: {
    color: palette.text,
    fontSize: 20,
    fontWeight: "700",
    fontFamily: fontFamilies.latin.bold,
  },
  serviceDescription: {
    color: palette.textSecondary,
    fontSize: 15,
    lineHeight: 21,

    fontFamily: fontFamilies.latin.regular,
  },
});
