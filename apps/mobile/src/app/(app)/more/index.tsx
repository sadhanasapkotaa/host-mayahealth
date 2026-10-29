import { useState } from "react";
import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import { PortalPage } from "@/components/portal";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { colors } from "@/constants/theme";
import { textStyles } from "@/components/ui";

const destinations = {
  profile: {
    label: "common:profile",
    description: "common:more_profile_description",
    icon: "person-outline",
    route: "/(app)/more/profile",
  },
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
          size={compact ? 26 : 28}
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
        size={20}
        color={featured ? colors.accent : colors.textSecondary}
        style={compact ? styles.compactChevron : undefined}
      />
    </Pressable>
  );
}

export default function MoreScreen() {
  return (
    <PortalPage title="common:more">
      <Text style={styles.intro}>{"common:more_description"}</Text>
      <Destination name="reports" featured />
      <View style={styles.pair}>
        <Destination name="family" compact />
        <Destination name="delivery" compact />
      </View>
      <View style={styles.utilities}>
        <Destination name="profile" />
        <View style={styles.divider} />
        <Destination name="healthDetails" />
      </View>
      <View style={styles.utilities}>
        <Destination name="rewards" />
        <View style={styles.divider} />
        <Destination name="settings" />
      </View>
    </PortalPage>
  );
}

const styles = StyleSheet.create({
  intro: {
    ...textStyles.body,
    color: colors.textSecondary,
    marginTop: -12,
    maxWidth: 340,
  },
  destination: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    minHeight: 94,
  },
  featured: {
    backgroundColor: colors.primary,
    borderRadius: 24,
    padding: 22,
    minHeight: 154,
    borderBottomWidth: 4,
    borderBottomColor: colors.accent,
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  featuredIcon: {
    width: 52,
    height: 64,
    borderWidth: 1,
    borderColor: colors.tabBarInactive,
    borderRadius: 10,
  },
  copy: { flex: 1, minWidth: 0, gap: 6 },
  label: { ...textStyles.heading, fontSize: 20, lineHeight: 28 },
  featuredLabel: { color: colors.textOnNavy, fontSize: 26, lineHeight: 34 },
  description: {
    ...textStyles.supporting,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  featuredDescription: { color: colors.textOnNavy },
  pair: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  compact: {
    flex: 1,
    flexBasis: 140,
    flexDirection: "column",
    alignItems: "flex-start",
    backgroundColor: colors.successSoft,
    borderRadius: 18,
    padding: 18,
    gap: 14,
  },
  compactIcon: { alignItems: "flex-start", width: 36, height: 32 },
  compactChevron: { alignSelf: "flex-end" },
  utilities: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginHorizontal: 18,
  },
  pressed: { opacity: 0.76 },
  focus: { outlineWidth: 2, outlineColor: colors.teal, outlineOffset: 3 },
});
