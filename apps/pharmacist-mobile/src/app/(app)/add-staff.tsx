import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Field,
  Header,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/enrollment-primitives";
import { storeConfig } from "@/config/store-config";
import { Colors, Spacing } from "@/constants/theme";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
export default function AddStaffScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [created, setCreated] = useState(false);
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Header
          storeName={storeConfig.storeName}
          eyebrow="Add staff"
          onBack={() => router.back()}
        />
        <Text style={styles.title}>Add a team member</Text>
        <Text style={styles.body}>
          Create a temporary staff login for someone at this pharmacy.
        </Text>
        <Field
          label="Full name"
          value={name}
          onChangeText={setName}
          placeholder="Staff member name"
        />
        {created ? (
          <Notice tone="success">
            Staff account created. Temporary password: Maya-Temp-2026. Share it
            securely with {name}.
          </Notice>
        ) : (
          <PrimaryButton
            label="Create staff account"
            onPress={() => name.trim() && setCreated(true)}
          />
        )}
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { paddingBottom: 40, gap: Spacing.two },
  title: {
    color: Colors.light.textOnNavy,
    fontSize: 30,
    fontWeight: "800",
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
