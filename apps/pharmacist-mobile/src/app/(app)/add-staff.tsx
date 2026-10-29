import { SafeAreaView } from "react-native-safe-area-context";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { Colors } from "@/constants/theme";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
export default function AddStaffScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [created, setCreated] = useState(false);
  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />
          <Text style={styles.title}>
            {"pharmacist-add-staff:add_a_team_member_b06f7d"}
          </Text>
          <Text style={styles.body}>
            {
              "pharmacist-add-staff:create_a_temporary_staff_login_for_someone_at_this_pharmacy_fdeb7a"
            }
          </Text>
          <Field
            label="pharmacist-add-staff:full_name_eeb692"
            value={name}
            onChangeText={setName}
            placeholder="pharmacist-add-staff:staff_member_name_edd9c1"
          />
          {created ? (
            <Notice tone="success">
              {uiMessage(
                "pharmacist-add-staff:staff_account_created_temporary_password_maya_temp_2026_share_it__f138de",
                { v0: name },
              )}
            </Notice>
          ) : (
            <PrimaryButton
              label="pharmacist-add-staff:create_staff_account_0da911"
              onPress={() => name.trim() && setCreated(true)}
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { paddingBottom: 40, gap: 16 },
  title: {
    color: Colors.light.textOnNavy,
    fontSize: 30,
    fontWeight: "700",
    marginTop: 20,

    fontFamily: fontFamilies.latin.bold,
  },
  body: {
    color: Colors.light.textOnNavy,
    opacity: 0.82,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fontFamilies.latin.regular,
  },
});
