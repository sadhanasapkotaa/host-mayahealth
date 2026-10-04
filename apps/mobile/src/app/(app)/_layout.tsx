import { fontFamilies } from "@mayahealth/theme";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, radius } from "@/constants/theme";

export default function AppLayout() {
  const bottomInset = useSafeAreaInsets().bottom;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,

        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.primaryForeground,

        tabBarShowLabel: true,

        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginBottom: Platform.OS === "ios" ? 0 : 6,

          fontFamily: fontFamilies.latin.semiBold,
        },

        tabBarItemStyle: {
          paddingTop: 8,
        },

        tabBarStyle: {
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,

          height: 72 + bottomInset,

          backgroundColor: colors.primary,

          borderTopWidth: 1,
          borderColor: "rgba(248, 246, 239, 0.32)",

          borderTopLeftRadius: radius.xl,
          borderTopRightRadius: radius.xl,

          paddingTop: 6,
          paddingBottom: 8 + bottomInset,

          shadowColor: colors.primary,
          shadowOffset: {
            width: 0,
            height: -4,
          },
          shadowOpacity: 0.08,
          shadowRadius: 20,
          elevation: 8,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={22}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="activities"
        options={{
          title: "Activities",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "checkmark-circle" : "checkmark-circle-outline"}
              size={22}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="maya"
        options={{
          title: "Maya",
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
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={22}
              color={color}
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
