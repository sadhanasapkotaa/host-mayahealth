import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { iconHeartbeat, iconPills } from "@mayahealth/brand-assets";
import { fontFamilies } from "@mayahealth/theme";
import { Header, Screen } from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

const palette = Colors.light;

type ServiceCardProps = {
  icon: number;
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
        <Image
          source={icon}
          style={styles.serviceGlyph}
          resizeMode="contain"
          accessible={false}
        />
      </View>
      <View style={styles.copy}>
        <Text style={styles.serviceTitle}>{title}</Text>
        <Text style={styles.serviceDescription}>{description}</Text>
      </View>
      <MaterialCommunityIcons
        name="chevron-right"
        size={30}
        color={palette.navy}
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
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header
            onBack={() => router.back()}
          />
          <Text style={styles.kicker}>CUSTOMER VISIT</Text>
          <Text style={styles.title}>What would you like to do?</Text>
          {params.customerName ? (
            <Text style={styles.customer}>For {params.customerName}</Text>
          ) : null}
          <View style={styles.cards}>
            <ServiceCard
              icon={iconHeartbeat}
              title="Health Check"
              description="Check health and vital measurements"
              onPress={() =>
                router.push({
                  pathname: "/(app)/health-check",
                  params: serviceParams,
                })
              }
            />
            <ServiceCard
              icon={iconPills}
              title="Buy Medication"
              description="Record a prescription and purchase"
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
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginTop: 10,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 37,
    fontWeight: "800",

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
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.navy,
  },
  serviceGlyph: { width: 34, height: 34 },
  copy: { flex: 1, gap: 5 },
  serviceTitle: {
    color: palette.text,
    fontSize: 20,
    fontWeight: "800",
    fontFamily: fontFamilies.latin.bold,
  },
  serviceDescription: {
    color: palette.textSecondary,
    fontSize: 15,
    lineHeight: 21,

    fontFamily: fontFamilies.latin.regular,
  },
});
