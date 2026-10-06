import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { PortalPage } from "@/components/portal";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { colors } from "@/constants/theme";
import { textStyles, uiStyles } from "@/components/ui";
export default function MoreScreen() {
  const items = [
    {
      label: "delivery:title",
      icon: "location-outline",
      route: "/(app)/more/delivery",
    },
    {
      label: "common:family",
      icon: "people-outline",
      route: "/(app)/more/family",
    },
    {
      label: "common:rewards",
      icon: "gift-outline",
      route: "/(app)/more/rewards",
    },
    {
      label: "common:settings",
      icon: "settings-outline",
      route: "/(app)/more/settings",
    },
  ] as const;
  return (
    <PortalPage title="common:more">
      {items.map((item) => (
        <Pressable
          key={item.label}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          onPress={() => router.push(item.route as Href)}
          style={({ pressed }) => [
            uiStyles.card,
            uiStyles.row,
            pressed && uiStyles.pressed,
          ]}
        >
          <View
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: colors.accentSoft,
            }}
          >
            <Ionicons name={item.icon} size={24} color={colors.primary} />
          </View>
          <Text style={[textStyles.heading, { flex: 1 }]}>{item.label}</Text>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={colors.textSecondary}
          />
        </Pressable>
      ))}
    </PortalPage>
  );
}
