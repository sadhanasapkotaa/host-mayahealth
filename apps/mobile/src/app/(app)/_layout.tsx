import { fontFamilies } from "@mayahealth/theme";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform, StyleSheet, View } from "react-native";

import { colors, radius } from "@/constants/theme";

export default function AppLayout() {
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
          left: 16,
          right: 16,
          bottom: Platform.OS === "ios" ? 18 : 16,

          height: 72,

          backgroundColor: colors.primary,

          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: "rgba(248, 246, 239, 0.18)",

          borderRadius: radius.xl,

          paddingTop: 6,
          paddingBottom: Platform.OS === "ios" ? 8 : 4,

          shadowColor: colors.primary,
          shadowOffset: {
            width: 0,
            height: 8,
          },
          shadowOpacity: 0.08,
          shadowRadius: 20,
          elevation: 8,
        },

        tabBarBackground: () => (
          <View
            style={{
              flex: 1,
              backgroundColor: colors.primary,
              borderRadius: radius.xl,
            }}
          />
        ),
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
              <Ionicons name="sparkles" size={20} color={colors.primary} />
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
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.secondary,
  },

  mayaIconActive: {
    backgroundColor: colors.accent,
  },
});
