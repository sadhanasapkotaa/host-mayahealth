import { useLanguage } from "@/lib/language-context";
import { semanticColors } from "@mayahealth/theme/tokens";
import { fontFamilies, withAlpha } from "@mayahealth/theme";
import { Ionicons } from "@expo/vector-icons";
import { Tabs, useRouter } from "expo-router";
import { StyleSheet, View, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocalizedText as Text } from "@/components/localized-text";
import { useTabBarHeight } from "@/hooks/use-tab-bar-height";

import { colors } from "@/constants/theme";

export default function AppLayout() {
  const { t } = useLanguage();
  const router = useRouter();
  const tabBarHeight = useTabBarHeight();
  const bottomInset = useSafeAreaInsets().bottom;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,

        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.primaryForeground,

        tabBarShowLabel: true,

        tabBarLabel: ({ color, children }) => (
          <Text
            numberOfLines={2}
            style={{
              color,
              fontSize: 12,
              lineHeight: 16,
              fontFamily: fontFamilies.latin.semiBold,
              textAlign: "center",
              flexShrink: 1,
            }}
          >
            {children}
          </Text>
        ),

        tabBarItemStyle: {
          paddingTop: 4,
        },

        tabBarStyle: {
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,

          height: tabBarHeight,

          backgroundColor: colors.primary,

          borderTopWidth: 1,
          borderColor: semanticColors["brand-border"],

          paddingTop: 6,
          paddingBottom: 8 + bottomInset,

          boxShadow: `0px -4px 20px ${withAlpha(colors.primary, 0.08)}`,
          elevation: 8,
        },
      }}
    >
      <Tabs.Screen name="family" options={{ href: null }} />
      <Tabs.Screen name="activities" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />

      <Tabs.Screen
        name="index"
        options={{
          title: t("common:overview"),
          tabBarLabel: ({ color }) => (
            <NavigationLabel
              label="common:home_tab"
              color={
                typeof color === "string" ? color : colors.primaryForeground
              }
            />
          ),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={22}
              color={
                typeof color === "string" ? color : colors.primaryForeground
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="records"
        options={{
          title: t("common:health_records"),
          tabBarLabel: ({ color }) => (
            <Text
              numberOfLines={2}
              style={{
                color,
                fontSize: 12,
                lineHeight: 16,
                fontFamily: fontFamilies.latin.semiBold,
                textAlign: "center",
              }}
            >
              {t("common:records_tab")}
            </Text>
          ),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "checkmark-circle" : "checkmark-circle-outline"}
              size={22}
              color={
                typeof color === "string" ? color : colors.primaryForeground
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="medications"
        options={{
          title: t("common:medications"),
          tabBarLabel: ({ color }) => (
            <NavigationLabel
              label="common:medicines_tab"
              color={
                typeof color === "string" ? color : colors.primaryForeground
              }
            />
          ),
          tabBarIcon: ({ color }) => (
            <Ionicons
              name="medical-outline"
              size={22}
              color={
                typeof color === "string" ? color : colors.primaryForeground
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="maya"
        options={{
          title: t("common:ask_maya"),
          tabBarLabel: ({ color }) => (
            <NavigationLabel
              label="common:maya_tab"
              color={
                typeof color === "string" ? color : colors.primaryForeground
              }
            />
          ),
          // The sparkles glyph always sits inside the gold pill (goldSoft when
          // idle, gold when focused), never on the navy bar -- so it must NOT
          // inherit tabBarInactiveTintColor (cream), which is only legible on
          // navy. Cream on goldSoft measured 1.15:1. Navy passes on both fills:
          // 9.35:1 on goldSoft, 5.48:1 on gold.
          tabBarIcon: ({ focused }) => (
            <View style={[styles.mayaIcon, focused && styles.mayaIconActive]}>
              <Ionicons name="sparkles" size={16} color={colors.primary} />
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="more"
        listeners={() => ({
          tabPress: (event) => {
            // Always open the menu, even when a nested screen was last active.
            event.preventDefault();
            router.navigate("/(app)/more");
          },
        })}
        options={{
          title: t("common:more"),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name="ellipsis-horizontal"
              size={22}
              color={
                typeof color === "string" ? color : colors.primaryForeground
              }
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  mayaIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary,
  },

  mayaIconActive: {
    backgroundColor: colors.accent,
  },
});

function NavigationLabel({
  label,
  color,
}: {
  label: string;
  color: ColorValue;
}) {
  return (
    <Text
      numberOfLines={2}
      style={{
        color,
        fontSize: 12,
        lineHeight: 16,
        fontFamily: fontFamilies.latin.semiBold,
        textAlign: "center",
        flexShrink: 1,
      }}
    >
      {label}
    </Text>
  );
}
