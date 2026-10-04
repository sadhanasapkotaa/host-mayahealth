import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import {
  Header,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors, radius } from "@/constants/theme";
import { demoSkipOtp } from "@/lib/demo-mode";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView, ScrollView, StyleSheet, View } from "react-native";

const palette = Colors.light;

export default function ConsentScreen() {
  const router = useRouter();
  const { phone, memberId, customerName } = useLocalSearchParams<{
    phone?: string;
    memberId?: string;
    customerName?: string;
  }>();

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Header onBack={() => router.back()} />
          <View style={styles.customerPill}>
            <MaterialCommunityIcons
              name="account"
              size={21}
              color={palette.header}
            />
            <Text style={styles.customerPillText}>Customer view</Text>
          </View>
          <Text style={styles.title}>
            Your health information,{`\n`}in one place.
          </Text>

          <Text style={styles.body}>
            MayaHealth helps you keep track of your{`\n`}health records and
            medicine history.
          </Text>

          <View style={styles.benefits}>
            <Benefit
              icon="clipboard-text"
              title="Your medical records"
              text="Access your hospital visits, test results and medical history."
            />

            <Benefit
              icon="pill"
              title="Your medications"
              text="Keep track of your current and past medicines."
            />

            <Benefit
              icon="shield-plus"
              title="Better care"
              text="Helps you and your doctor make informed decisions."
            />

            <Benefit
              icon="lock"
              title="Your control"
              text="You decide what information to share and who can see it."
            />
          </View>

          <View style={styles.divider} />

          <Text style={styles.question}>Would you like to continue?</Text>

          <PrimaryButton
            label="Yes, I agree    →"
            onPress={() =>
              router.push({
                pathname: demoSkipOtp
                  ? "/(app)/enrollment-vitals"
                  : "/(app)/otp",
                params: {
                  phone: phone ?? "",
                  memberId: memberId ?? "",
                  customerName: customerName ?? "",
                  customerType: "demo",
                },
              })
            }
          />

          <SecondaryButton
            label="Not now"
            onPress={() => router.replace("/(app)")}
          />
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}

function Benefit({
  icon,
  title,
  text,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  text: string;
}) {
  return (
    <View style={styles.benefit}>
      <View style={styles.benefitIcon}>
        <MaterialCommunityIcons name={icon} size={29} color={palette.accent} />
      </View>

      <View style={styles.benefitCopy}>
        <Text style={styles.benefitTitle}>{title}</Text>
        <Text style={styles.benefitText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  content: {
    paddingBottom: 38,
    gap: 16,
  },

  customerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: radius.card,
    backgroundColor: palette.surface,
  },

  customerPillText: {
    color: palette.success,
    fontSize: 13,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },

  title: {
    color: palette.textOnNavy,
    fontSize: 30,
    lineHeight: 39,
    fontWeight: "800",
    marginTop: 1,

    fontFamily: fontFamilies.latin.bold,
  },

  body: {
    color: palette.textOnNavy,
    fontSize: 17,
    lineHeight: 20,

    fontFamily: fontFamilies.latin.regular,
  },

  benefits: {
    gap: 11,
    marginTop: 3,
  },

  benefit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    padding: 16,
    borderRadius: 13,
    backgroundColor: palette.surface,
  },

  benefitIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: palette.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  benefitCopy: {
    flex: 1,
    gap: 3,
  },

  benefitTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  benefitText: {
    color: palette.textSecondary,
    fontSize: 14,
    lineHeight: 21,

    fontFamily: fontFamilies.latin.regular,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    borderRadius: 13,
    backgroundColor: palette.surface,
  },

  infoText: {
    color: palette.header,
    fontSize: 15,
    fontWeight: "800",

    fontFamily: fontFamilies.latin.bold,
  },

  divider: {
    height: 1,
    backgroundColor: palette.borderSubtle,
    marginTop: 2,
  },

  question: {
    color: palette.textOnNavy,
    fontSize: 26,
    fontWeight: "800",
    marginTop: 2,

    fontFamily: fontFamilies.latin.bold,
  },

  bottomWave: {
    height: 30,
    marginHorizontal: -20,
    backgroundColor: palette.successSoft,
    borderTopLeftRadius: 90,
    borderTopRightRadius: 35,
  },
});
