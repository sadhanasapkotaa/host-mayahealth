import { StyleSheet } from "react-native";
import { router } from "expo-router";
import { PortalPage } from "@/components/portal";
import { LocalizedText as Text } from "@/components/localized-text";
import { colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";

export default function FemaleHealthScreen() {
  return (
    <PortalPage title="common:female_health" onBack={() => router.back()}>
      <Text style={styles.body}>{"common:female_health_intro"}</Text>
    </PortalPage>
  );
}

const styles = StyleSheet.create({
  body: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
});
