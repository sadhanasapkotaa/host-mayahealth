import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { useLanguage } from "@/lib/language-context";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { Screen } from "@mayahealth/theme/components";
import { colors, radius } from "@/constants/theme";
import { MayaMessage } from "@/components/maya-message";
import { askMaya } from "@/services/health.service";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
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
  const { height } = useWindowDimensions();
  const compact = height < 650;
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [sendFocused, setSendFocused] = useState(false);
  const [focusedSuggestion, setFocusedSuggestion] = useState<string | null>(
    null,
  );
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [inputHeight, setInputHeight] = useState(24);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const followLatest = useRef(true);
  const sending = useRef(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const scrollToLatest = () => {
    if (messages.length && followLatest.current)
      scroll.current?.scrollToEnd({ animated: false });
  };
  async function submit() {
    const question = message.trim();
    if (!question || sending.current) return;
    sending.current = true;
    followLatest.current = true;
    setMessage("");
    setInputHeight(24);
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
      setMessage((current) => current || question);
    } finally {
      sending.current = false;
      setLoading(false);
    }
  }
  const canSend = Boolean(message.trim()) && !loading;
  return (
    <Screen fullBleed tone="light">
      {focused && <StatusBar style="dark" />}
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <Ionicons
            name="sparkles-outline"
            size={22}
            color={colors.teal}
            accessible={false}
          />
          <Text accessibilityRole="header" style={styles.title}>
            {"mobile-maya:ask_maya_0c5fdc"}
          </Text>
        </View>
        <KeyboardAvoidingView
          style={styles.screen}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            ref={scroll}
            style={styles.scroll}
            contentContainerStyle={[
              styles.content,
              !messages.length && styles.emptyContent,
              !messages.length && compact && styles.compactContent,
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={scrollToLatest}
            onLayout={scrollToLatest}
            scrollEventThrottle={100}
            onScroll={({
              nativeEvent: { contentOffset, layoutMeasurement, contentSize },
            }) => {
              followLatest.current =
                contentSize.height -
                  contentOffset.y -
                  layoutMeasurement.height <
                80;
            }}
          >
            {!messages.length ? (
              <View style={[styles.welcome, compact && styles.compactWelcome]}>
                {!compact && (
                  <View style={styles.mayaMark}>
                    <Ionicons
                      name="sparkles"
                      size={30}
                      color={colors.accent}
                      accessible={false}
                    />
                  </View>
                )}
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.welcomeTitle,
                    compact && styles.compactWelcomeTitle,
                  ]}
                >
                  {"mobile-maya:what_s_on_your_mind_1a5ba3"}
                </Text>
                <View style={styles.suggestions}>
                  {suggestions.map((item) => (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      onPress={() => {
                        setMessage(t(item));
                        input.current?.focus();
                      }}
                      onFocus={() => setFocusedSuggestion(item)}
                      onBlur={() => setFocusedSuggestion(null)}
                      style={({ pressed }) => [
                        styles.suggestion,
                        pressed && styles.pressed,
                        focusedSuggestion === item && styles.focus,
                      ]}
                    >
                      <Text style={styles.suggestionText}>{item}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <View style={styles.conversation}>
                {messages.map((item, index) => (
                  <View
                    key={`${item.role}-${index}`}
                    style={
                      item.role === "user"
                        ? styles.userMessage
                        : styles.mayaMessage
                    }
                  >
                    {item.role === "maya" ? (
                      <MayaMessage text={item.text} />
                    ) : (
                      <Text
                        selectable
                        accessibilityLabel={`${t("common:you")}: ${item.text}`}
                        style={[styles.messageText, styles.sentText]}
                      >
                        {item.text}
                      </Text>
                    )}
                  </View>
                ))}
                {loading && (
                  <View
                    accessibilityLiveRegion="polite"
                    style={styles.thinking}
                  >
                    <ActivityIndicator size="small" color={colors.teal} />
                    <Text style={styles.thinkingText}>
                      {"mobile-maya:maya_is_thinking_cda330"}
                    </Text>
                  </View>
                )}
                {error ? (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                ) : null}
              </View>
            )}
          </ScrollView>
          <View
            style={[
              styles.composer,
              { marginBottom: keyboardOpen ? 0 : tabBarHeight },
            ]}
          >
            <View
              style={[styles.inputWrap, inputFocused && styles.inputFocused]}
            >
              <TextInput
                ref={input}
                value={message}
                onChangeText={setMessage}
                accessibilityLabel="mobile-maya:ask_maya_anything_34e908"
                placeholder="mobile-maya:ask_maya_anything_34e908"
                placeholderTextColor={colors.textSecondary}
                multiline
                maxLength={2000}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                onContentSizeChange={({ nativeEvent }) =>
                  setInputHeight(
                    Math.min(120, Math.max(24, nativeEvent.contentSize.height)),
                  )
                }
                style={[styles.input, { height: inputHeight }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="common:send_message"
                accessibilityState={{ disabled: !canSend, busy: loading }}
                disabled={!canSend}
                onPress={submit}
                onFocus={() => setSendFocused(true)}
                onBlur={() => setSendFocused(false)}
                style={({ pressed }) => [
                  styles.send,
                  !canSend && styles.disabled,
                  pressed && styles.pressed,
                  sendFocused && styles.focus,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={colors.textOnNavy} />
                ) : (
                  <Ionicons
                    name="arrow-up"
                    size={23}
                    color={colors.textOnNavy}
                    accessible={false}
                  />
                )}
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
  safe: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  header: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 20,
    lineHeight: 28,
    color: colors.text,
  },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 24,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  },
  emptyContent: { justifyContent: "center" },
  compactContent: { paddingVertical: 12 },
  compactWelcome: { paddingVertical: 12, gap: 16 },
  compactWelcomeTitle: { fontSize: 24, lineHeight: 32 },
  welcome: { alignItems: "center", gap: 24, paddingVertical: 20 },
  mayaMark: {
    width: 64,
    height: 64,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeTitle: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 28,
    lineHeight: 36,
    color: colors.text,
    textAlign: "center",
  },
  suggestions: { alignItems: "center", gap: 8, width: "100%", maxWidth: 480 },
  suggestion: {
    maxWidth: "100%",
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 11,
    justifyContent: "center",
  },
  suggestionText: {
    fontFamily: fontFamilies.latin.medium,
    color: colors.primary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  conversation: { gap: 24 },
  userMessage: {
    alignSelf: "flex-end",
    maxWidth: "88%",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.primary,
  },
  sentText: { color: colors.textOnNavy },
  mayaMessage: {
    width: "100%",
    padding: 16,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
  },
  messageText: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 16,
    lineHeight: 26,
    color: colors.text,
  },
  thinking: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 32,
  },
  thinkingText: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  error: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.destructive,
    backgroundColor: colors.errorSoft,
    borderRadius: 12,
    padding: 12,
  },
  composer: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: colors.background,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
    padding: 10,
    paddingLeft: 18,
    minHeight: 64,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 28,
    backgroundColor: colors.surface,
  },
  inputFocused: { borderColor: colors.teal },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 24,
    maxHeight: 120,
    paddingVertical: 0,
    marginVertical: 10,
    fontFamily: fontFamilies.latin.regular,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
    textAlignVertical: "top",
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
  focus: { outlineWidth: 2, outlineColor: colors.teal, outlineOffset: 2 },
  disclaimer: {
    marginTop: 8,
    paddingHorizontal: 4,
    fontFamily: fontFamilies.latin.regular,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    color: colors.text,
    opacity: 0.8,
  },
});
