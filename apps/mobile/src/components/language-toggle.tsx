import { View } from "react-native";
import { Action, uiStyles } from "./ui";
import { useLanguage } from "@/lib/language-context";

export function LanguageToggle({
  tone = "inverse",
}: {
  tone?: "inverse" | "default";
}) {
  const { language, setLanguage, t } = useLanguage();
  return (
    <View
      accessibilityLabel={t("common:appLanguage")}
      style={[
        uiStyles.row,
        { alignSelf: "flex-start", marginBottom: tone === "inverse" ? 12 : 0 },
      ]}
    >
      <Action
        compact
        variant={language === "en" ? "primary" : "secondary"}
        label="common:english"
        accessibilityLabel="common:useEnglish"
        accessibilityRole="radio"
        accessibilityState={{ checked: language === "en" }}
        onPress={() => setLanguage("en")}
      />
      <Action
        compact
        variant={language === "ne" ? "primary" : "secondary"}
        label="common:nepali"
        accessibilityLabel="common:useNepali"
        accessibilityRole="radio"
        accessibilityState={{ checked: language === "ne" }}
        onPress={() => setLanguage("ne")}
      />
    </View>
  );
}
