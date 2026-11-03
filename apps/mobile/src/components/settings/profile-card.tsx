import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";
import { useCustomerSession } from "@/lib/session-store";

export function ProfileCard() {
  const member = useCustomerSession((state) => state.user);
  const initial = member?.fullName?.trim().charAt(0).toUpperCase() || "M";
  const subtitle = member?.phoneNumber ?? member?.phone ?? member?.email ?? "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="common:profile"
      onPress={() => router.push("/(app)/more/profile")}
      style={({ pressed }) => [styles.profile, pressed && styles.pressed]}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>
      <View style={styles.copy}>
        <Text style={styles.name} numberOfLines={1}>
          {member?.fullName ?? ""}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Ionicons
        name="chevron-forward"
        accessible={false}
        size={18}
        color={colors.textSecondary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.primary,
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  name: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 18,
    lineHeight: 26,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  pressed: { opacity: 0.76 },
});
