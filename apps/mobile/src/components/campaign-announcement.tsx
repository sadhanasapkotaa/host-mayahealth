import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { fontFamilies } from "@mayahealth/theme";
import { LocalizedPressable as Pressable, LocalizedText as Text } from "@/components/localized-text";
import { colors, radius } from "@/constants/theme";
import { useCustomerQuery } from "@/lib/customer-query";
import { useLanguage } from "@/lib/language-context";
import { getCampaignOffers } from "@/services/health.service";

export function CampaignAnnouncement({ style }: { style?: StyleProp<ViewStyle> }) {
  const { language } = useLanguage();
  const offers = useCustomerQuery("offers", getCampaignOffers);
  const offer = offers.data?.[0];
  if (!offer || offers.isError) return null;

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push("/(app)/more/rewards")}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <Ionicons name="gift-outline" size={25} color={colors.primary} accessible={false} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.label}>{"common:campaign_offers"}</Text>
        <Text style={styles.title}>{offer.title[language]}</Text>
        <Text style={styles.link}>{"common:view_campaign_offers"}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textOnNavy} accessible={false} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  pressed: { opacity: 0.88 },
  icon: { backgroundColor: colors.secondary, borderRadius: radius.md, padding: 10 },
  copy: { flex: 1, minWidth: 0 },
  label: { color: colors.textOnNavy, fontSize: 13 },
  title: { color: colors.textOnNavy, fontSize: 18, fontFamily: fontFamilies.latin.bold },
  link: { color: colors.textOnNavy, fontSize: 13, textDecorationLine: "underline", marginTop: 4 },
});
