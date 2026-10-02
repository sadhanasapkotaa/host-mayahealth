import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { StyleSheet, View } from "react-native";
import { Colors } from "@/constants/theme";
import { useLanguage, type AppLanguage } from "@/lib/language-context";

const palette = Colors.light;

export function LanguageToggle({
  tone = "inverse",
}: {
  tone?: "inverse" | "default";
}) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <View
      accessibilityLabel={t("App language")}
      style={[styles.container, tone === "default" && styles.lightContainer]}
      accessibilityRole="radiogroup"
    >
      {(
        [
          ["en", "English", "Use English"],
          ["ne", "नेपाली", "Use Nepali"],
        ] as const
      ).map(([value, label, accessibilityLabel]) => (
        <Pressable
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ checked: language === value }}
          accessibilityLabel={t(accessibilityLabel)}
          onPress={() => setLanguage(value as AppLanguage)}
          style={[
            styles.option,
            tone === "default" && styles.lightOption,
            language === value && styles.selected,
            language === value && tone === "default" && styles.lightSelected,
          ]}
        >
          <Text
            style={[
              styles.label,
              tone === "default" && styles.lightLabel,
              language === value && styles.selectedLabel,
              language === value && tone === "default" && styles.lightSelectedLabel,
            ]}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignSelf: "flex-start",
    padding: 3,
    borderRadius: 999,
    backgroundColor: "rgba(248, 246, 239, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(248, 246, 239, 0.28)",
  },
  option: {
    minWidth: 56,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  selected: { backgroundColor: palette.cream },
  lightContainer: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  },
  lightOption: { minWidth: 56 },
  lightSelected: { backgroundColor: palette.navy },
  label: {
    color: palette.cream,
    fontSize: 13,
    fontWeight: "700",
  },
  selectedLabel: { color: palette.navy },
  lightLabel: { color: palette.navy },
  lightSelectedLabel: { color: palette.cream },
});
