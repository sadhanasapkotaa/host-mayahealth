import {
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/enrollment-primitives";
import { Colors } from "@/constants/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";

const palette = Colors.light;

export default function ConsentScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();

  return (
    <Screen>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.topBar}>
            <Text style={styles.back} onPress={() => router.back()}>
              ←
            </Text>

            <View style={styles.topTitleWrap}>
              <Text style={styles.topTitle}>Consent Ceremony</Text>
              <Text style={styles.topSubtitle}>Customer view</Text>
            </View>

            <View style={styles.customerPill}>
              <MaterialCommunityIcons
                name="account"
                size={21}
                color="#087F78"
              />
              <Text style={styles.customerPillText}>Customer view</Text>
            </View>
          </View>

          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <MaterialCommunityIcons
                name="heart-pulse"
                size={30}
                color="#FFFFFF"
              />
            </View>

            <Text style={styles.brandName}>MayaHealth</Text>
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
                pathname: "/(app)/otp",
                params: { phone: phone ?? "" },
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
        <MaterialCommunityIcons name={icon} size={29} color="#087F78" />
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

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    minHeight: 60,
  },

  back: {
    color: "#0D5362",
    fontSize: 34,
    lineHeight: 36,
    fontWeight: "300",
  },

  topTitleWrap: {
    flex: 1,
    gap: 1,
  },

  topTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: "800",
  },

  topSubtitle: {
    color: palette.textSecondary,
    fontSize: 14,
  },

  customerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 22,
    backgroundColor: "#E2F8F2",
  },

  customerPillText: {
    color: "#087F78",
    fontSize: 13,
    fontWeight: "700",
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 12,
  },

  brandMark: {
    width: 50,
    height: 50,
    borderRadius: 13,
    backgroundColor: "#087F78",
    alignItems: "center",
    justifyContent: "center",
  },

  brandName: {
    color: "#087F78",
    fontSize: 23,
    fontWeight: "800",
  },

  title: {
    color: palette.text,
    fontSize: 30,
    lineHeight: 39,
    fontWeight: "800",
    marginTop: 1,
  },

  body: {
    color: palette.textSecondary,
    fontSize: 17,
    lineHeight: 20,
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
    backgroundColor: "#F0FBFA",
  },

  benefitIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#DDF6F0",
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
  },

  benefitText: {
    color: palette.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderWidth: 1,
    borderColor: "#BFE8E1",
    borderRadius: 13,
    backgroundColor: "#F8FDFC",
  },

  infoText: {
    color: "#0D5362",
    fontSize: 15,
    fontWeight: "800",
  },

  divider: {
    height: 1,
    backgroundColor: "#E0EBEF",
    marginTop: 2,
  },

  question: {
    color: palette.text,
    fontSize: 26,
    fontWeight: "800",
    marginTop: 2,
  },

  bottomWave: {
    height: 30,
    marginHorizontal: -20,
    backgroundColor: "#E3FAF4",
    borderTopLeftRadius: 90,
    borderTopRightRadius: 35,
  },
});
