import { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { brandColors, Colors, fontFamilies } from "@mayahealth/theme";
import { LocalizedPressable, LocalizedText } from "./localized-text";
import { useLanguage } from "@/lib/language-context";

const segmentWidth = 40;

export function LanguageToggle({
  tone = "inverse",
}: {
  tone?: "inverse" | "default";
}) {
  const { language, setLanguage, t } = useLanguage();
  const [position] = useState(
    () => new Animated.Value(language === "ne" ? segmentWidth : 0),
  );
  useEffect(() => {
    const animation = Animated.timing(position, {
      toValue: language === "ne" ? segmentWidth : 0,
      duration: 180,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [language, position]);

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t("common:appLanguage")}
      style={[styles.track, tone === "inverse" && styles.inverse]}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.thumb, { transform: [{ translateX: position }] }]}
      />
      {(["en", "ne"] as const).map((locale) => (
        <LocalizedPressable
          key={locale}
          accessibilityRole="radio"
          accessibilityLabel={
            locale === "en" ? "common:useEnglish" : "common:useNepali"
          }
          accessibilityState={{ checked: language === locale }}
          onPress={() => setLanguage(locale)}
          hitSlop={{ top: 6, bottom: 6 }}
          style={styles.segment}
        >
          <LocalizedText
            style={[styles.label, language === locale && styles.selected]}
          >
            {locale === "en" ? "EN" : "ने"}
          </LocalizedText>
        </LocalizedPressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    alignSelf: "flex-start",
    flexDirection: "row",
    paddingHorizontal: 3,
    borderRadius: 18,
    backgroundColor: brandColors.border,
  },
  inverse: { marginBottom: 12 },
  thumb: {
    position: "absolute",
    top: 3,
    left: 3,
    bottom: 3,
    width: segmentWidth,
    borderRadius: 15,
    backgroundColor: brandColors.white,
  },
  segment: {
    width: segmentWidth,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    color: Colors.light.textSecondary,
    fontSize: 13,
    fontFamily: fontFamilies.latin.bold,
  },
  selected: { color: Colors.light.text },
});
