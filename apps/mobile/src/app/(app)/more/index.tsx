import { useState } from "react";
import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import { PortalPage } from "@/components/portal";
import { ProfileCard } from "@/components/settings/profile-card";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";
import { textStyles } from "@/components/ui";

const destinations = {
  healthDetails: {
    label: "common:health_details",
    description: "common:more_health_details_description",
    icon: "medical-outline",
    route: "/(app)/more/health-details",
  },
  reports: {
    label: "web-records:reports",
    description: "common:more_reports_description",
    icon: "documents-outline",
    route: "/(app)/more/reports",
  },
  family: {
    label: "common:family",
    description: "common:more_family_description",
    icon: "people-outline",
    route: "/(app)/more/family",
  },
  delivery: {
    label: "delivery:title",
    description: "common:more_delivery_description",
    icon: "location-outline",
    route: "/(app)/more/delivery",
  },
  rewards: {
    label: "common:rewards",
    description: "common:more_rewards_description",
    icon: "gift-outline",
    route: "/(app)/more/rewards",
  },
  settings: {
    label: "common:settings",
    description: "common:more_settings_description",
    icon: "settings-outline",
    route: "/(app)/more/settings",
  },
  femaleHealth: {
    label: "common:female_health",
    description: "common:more_female_health_description",
    icon: "female-outline",
    route: "/(app)/more/female-health",
  },
} as const;

function Destination({
  name,
  featured = false,
  compact = false,
}: {
  name: keyof typeof destinations;
  featured?: boolean;
  compact?: boolean;
}) {
  const item = destinations[name];
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityHint={item.description}
      onPress={() => router.push(item.route as Href)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.destination,
        featured && styles.featured,
        compact && styles.compact,
        pressed && styles.pressed,
        focused && styles.focus,
      ]}
    >
      <View
        style={[
          styles.icon,
          featured && styles.featuredIcon,
          compact && styles.compactIcon,
        ]}
      >
        <Ionicons
          name={item.icon}
          size={featured ? 26 : 22}
          accessible={false}
          color={
            featured ? colors.accent : compact ? colors.teal : colors.primary
          }
        />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.label, featured && styles.featuredLabel]}>
          {item.label}
        </Text>
        <Text
          style={[styles.description, featured && styles.featuredDescription]}
        >
          {item.description}
        </Text>
      </View>
      <Ionicons
        name="chevron-forward"
        accessible={false}
        size={18}
        color={featured ? colors.accent : colors.textSecondary}
        style={compact ? styles.compactChevron : undefined}
      />
    </Pressable>
  );
}

export default function MoreScreen() {
  return (
    <PortalPage title="common:more">
      <ProfileCard />
      <Destination name="reports" featured />
      <View style={styles.pair}>
        <Destination name="family" compact />
        <Destination name="delivery" compact />
      </View>
      <View style={styles.utilities}>
        <Destination name="rewards" />
        <View style={styles.divider} />
        <Destination name="healthDetails" />
        <View style={styles.divider} />
        <Destination name="femaleHealth" />
        <View style={styles.divider} />
        <Destination name="settings" />
      </View>
    </PortalPage>
  );
}

const styles = StyleSheet.create({
  destination: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    minHeight: 78,
  },
  featured: {
    backgroundColor: colors.primary,
    borderRadius: 22,
    padding: 18,
    minHeight: 116,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.successSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  featuredIcon: {
    width: 44,
    height: 52,
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.tabBarInactive,
    borderRadius: 10,
  },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  label: {
    ...textStyles.heading,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 17,
    lineHeight: 24,
  },
  featuredLabel: { color: colors.textOnNavy, fontSize: 22, lineHeight: 28 },
  description: {
    ...textStyles.supporting,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  featuredDescription: { color: colors.textOnNavy },
  pair: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  compact: {
    flex: 1,
    flexBasis: 120,
    minWidth: 120,
    flexDirection: "column",
    alignItems: "flex-start",
    backgroundColor: colors.successSoft,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  compactIcon: {
    width: 36,
    height: 36,
    backgroundColor: colors.surface,
    borderRadius: 10,
  },
  compactChevron: { position: "absolute", top: 16, right: 14 },
  utilities: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginLeft: 66,
    marginRight: 14,
  },
  pressed: { opacity: 0.76 },
  focus: { outlineWidth: 2, outlineColor: colors.teal, outlineOffset: 3 },
});
