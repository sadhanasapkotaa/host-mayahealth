import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { useLanguage } from "@/lib/language-context";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { semanticColors } from "@mayahealth/theme/tokens";
import { fontFamilies } from "@mayahealth/theme";
import { Screen } from "@mayahealth/theme/components";
import { colors, radius, spacing } from "@/constants/theme";
import { askMaya } from "@/services/health.service";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Message = { role: "user" | "maya"; text: string };
const suggestions = [
  "mobile-maya:how_can_i_improve_my_sleep_ec74bb",
  "mobile-maya:what_should_i_know_about_my_medicines_2ebcda",
  "mobile-maya:help_me_understand_my_symptoms_67e9c7",
];

export default function MayaScreen() {
  const { t } = useLanguage();
  const tabBarHeight = useTabBarHeight();
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    const question = message.trim();
    if (!question || loading) return;
    setMessage("");
    setError("");
    setMessages((current) => [...current, { role: "user", text: question }]);
    setLoading(true);
    try {
      const answer = await askMaya(question);
      setMessages((current) => [...current, { role: "maya", text: answer }]);
    } catch {
      setError(
        "mobile-maya:maya_is_unavailable_right_now_please_try_again_5a04bd",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <Screen fullBleed>
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
          style={styles.screen}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={90}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.eyebrow}>
              {"mobile-maya:your_health_companion_e8b886"}
            </Text>
            <Text style={styles.title}>{"mobile-maya:ask_maya_0c5fdc"}</Text>
            <Text style={styles.subtitle}>
              {
                "mobile-maya:thoughtful_guidance_for_the_questions_that_matter_to_you_98d794"
              }
            </Text>
            {!messages.length ? (
              <>
                <View style={styles.hero}>
                  <Text style={styles.badge}>
                    {"mobile-maya:maya_here_to_help_813c62"}
                  </Text>
                  <Text style={styles.heroTitle}>
                    {"mobile-maya:what_s_on_your_mind_1a5ba3"}
                  </Text>
                  <Text style={styles.heroText}>
                    {
                      "mobile-maya:ask_about_symptoms_medicines_healthy_habits_or_simply_learn_more__300080"
                    }
                  </Text>
                </View>
                <Text style={styles.sectionTitle}>
                  {"mobile-maya:you_could_ask_e7ad95"}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.suggestions}
                >
                  {suggestions.map((item) => (
                    <Pressable
                      key={item}
                      style={styles.suggestion}
                      accessibilityRole="button"
                      onPress={() => setMessage(t(item))}
                    >
                      <Text style={styles.suggestionText}>{item}</Text>
                      <Text style={styles.arrow}>↗</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            ) : null}
            <View
              style={[
                styles.conversation,
                messages.length > 0 && styles.activeConversation,
              ]}
            >
              {messages.length ? (
                messages.map((item, index) => (
                  <View
                    key={`${item.role}-${index}`}
                    style={[
                      styles.bubble,
                      item.role === "user"
                        ? styles.userBubble
                        : styles.mayaBubble,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleLabel,
                        item.role === "user" && styles.userBubbleLabel,
                      ]}
                    >
                      {item.role === "user" ? "common:you" : "common:maya"}
                    </Text>
                    <Text
                      style={[
                        styles.bubbleText,
                        item.role === "user" && styles.userBubbleText,
                      ]}
                    >
                      {item.text}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.empty}>
                  {"mobile-maya:maya_is_ready_whenever_you_are_80fc7c"}
                </Text>
              )}
              {loading ? (
                <Text style={styles.loading}>
                  {"mobile-maya:maya_is_thinking_cda330"}
                </Text>
              ) : null}
              {error ? <Text style={styles.error}>{error}</Text> : null}
            </View>
          </ScrollView>
          <View style={[styles.composer, { marginBottom: tabBarHeight }]}>
            <View style={styles.inputWrap}>
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="mobile-maya:ask_maya_anything_34e908"
                placeholderTextColor={colors.textSecondary}
                multiline
                maxLength={2000}
                style={styles.input}
                onSubmitEditing={submit}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="common:send_message"
                accessibilityState={{
                  disabled: !message.trim() || loading,
                  busy: loading,
                }}
                disabled={!message.trim() || loading}
                onPress={submit}
                style={[
                  styles.send,
                  (!message.trim() || loading) && styles.disabled,
                ]}
              >
                <Text style={styles.sendText}>↑</Text>
              </Pressable>
            </View>
            <Text style={styles.disclaimer}>
              {
                "mobile-maya:maya_provides_general_health_information_and_is_not_a_substitute__65c9a7"
              }
            </Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    padding: 20,
    paddingTop: 24,
    paddingBottom: 28,
    width: "100%",
    maxWidth: 800,
    alignSelf: "center",
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.8,
    color: colors.textOnNavy,
    opacity: 0.78,

    fontFamily: fontFamilies.latin.bold,
  },
  title: {
    marginTop: 9,
    fontFamily: fontFamilies.latin.bold,
    fontSize: 36,
    color: colors.textOnNavy,
  },
  subtitle: {
    marginTop: 7,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textOnNavy,
    opacity: 0.78,

    fontFamily: fontFamilies.latin.bold,
  },
  hero: {
    marginTop: 25,
    marginBottom: 25,
    minHeight: 205,
    padding: 22,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.bold,
  },
  heroTitle: {
    marginTop: 38,
    fontFamily: fontFamilies.latin.bold,
    fontSize: 28,
    color: colors.text,
  },
  heroText: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 19,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.regular,
  },
  sectionTitle: {
    marginBottom: 12,
    fontSize: 16,
    fontWeight: "700",
    color: colors.textOnNavy,

    fontFamily: fontFamilies.latin.bold,
  },
  suggestions: { gap: 10, paddingRight: 20, marginBottom: 24 },
  suggestion: {
    width: 190,
    minHeight: 82,
    justifyContent: "space-between",
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  suggestionText: {
    maxWidth: 155,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.text,

    fontFamily: fontFamilies.latin.semiBold,
  },
  arrow: {
    alignSelf: "flex-end",
    color: colors.primary,
    fontSize: 17,
    fontFamily: fontFamilies.latin.regular,
  },
  conversation: { gap: 10 },
  activeConversation: { paddingTop: 12, paddingBottom: 18 },
  empty: {
    paddingVertical: 25,
    textAlign: "center",
    color: colors.textOnNavy,
    opacity: 0.78,
  },
  bubble: { padding: 14, borderRadius: radius.lg, maxWidth: "92%" },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: semanticColors["brand-border"],
  },
  mayaBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleLabel: {
    marginBottom: 5,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: colors.textSecondary,

    fontFamily: fontFamilies.latin.bold,
  },
  userBubbleLabel: { color: colors.primaryForeground, opacity: 0.8 },
  bubbleText: { lineHeight: 20, color: colors.text },
  userBubbleText: { color: colors.primaryForeground },
  loading: {
    color: colors.textOnNavy,
    opacity: 0.78,
    fontSize: 12,
    fontFamily: fontFamilies.latin.regular,
  },
  error: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.lg,
    backgroundColor: colors.errorSoft,
    borderWidth: 1,
    borderColor: colors.error,
    color: colors.destructive,
    fontSize: 12,
    fontFamily: fontFamilies.latin.regular,
  },
  composer: {
    width: "100%",
    maxWidth: 800,
    alignSelf: "center",
    paddingHorizontal: spacing.xxl,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: "transparent",
    borderTopWidth: 1,
    borderTopColor: semanticColors["brand-border"],
  },
  inputWrap: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 15,
    paddingRight: 7,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  input: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 12,
    maxHeight: 90,
    color: colors.text,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fontFamilies.latin.regular,
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  disabled: { opacity: 0.35 },
  sendText: {
    fontSize: 20,
    color: colors.primary,
    fontFamily: fontFamilies.latin.regular,
  },
  disclaimer: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    color: colors.textOnNavy,
    opacity: 0.78,

    fontFamily: fontFamilies.latin.regular,
  },
});
