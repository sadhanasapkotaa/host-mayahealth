import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { colors, radius, spacing } from "@/constants/theme";

const suggestions = [
  "How can I improve my sleep?",
  "What should I know about my medicines?",
  "Help me understand my symptoms",
];

export default function MayaScreen() {
  const [message, setMessage] = useState("");

  function askMaya() {
    if (!message.trim()) return;

    // Maya API connection will be added here.
    setMessage("");
  }

  return (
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
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR HEALTH COMPANION</Text>

            <Text style={styles.title}>Ask Maya</Text>

            <Text style={styles.subtitle}>
              Thoughtful guidance for the questions that matter to you.
            </Text>
          </View>

          <View style={styles.mayaMark}>
            <View style={styles.mayaInner}>
              <View style={styles.mayaDot} />
            </View>
          </View>
        </View>

        {/* Maya Introduction */}
        <View style={styles.hero}>
          <View style={styles.heroOrbLarge} />
          <View style={styles.heroOrbSmall} />

          <View style={styles.heroTop}>
            <View style={styles.heroIcon}>
              <Text style={styles.heroIconText}>✦</Text>
            </View>

            <View style={styles.onlineBadge}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>HERE TO HELP</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>What’s on your mind?</Text>

          <Text style={styles.heroDescription}>
            You can ask Maya about symptoms, medicines, healthy habits, or
            simply learn more about your health.
          </Text>
        </View>

        {/* Suggestions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>You could ask</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.suggestions}
          >
            {suggestions.map((suggestion) => (
              <Pressable
                key={suggestion}
                style={({ pressed }) => [
                  styles.suggestion,
                  pressed && styles.pressed,
                ]}
                onPress={() => setMessage(suggestion)}
              >
                <Text style={styles.suggestionText}>{suggestion}</Text>
                <Text style={styles.suggestionArrow}>↗</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Conversation Empty State */}
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>✦</Text>
          </View>

          <Text style={styles.emptyTitle}>Start a conversation</Text>

          <Text style={styles.emptyText}>
            Maya is ready whenever you are. Ask a question below and we'll take
            it from there.
          </Text>
        </View>
      </ScrollView>

      {/* Message Composer */}
      <View style={styles.composerContainer}>
        <View style={styles.composer}>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Ask Maya anything..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={2000}
            style={styles.input}
            returnKeyType="send"
            blurOnSubmit={false}
          />

          <Pressable
            disabled={!message.trim()}
            onPress={askMaya}
            style={({ pressed }) => [
              styles.sendButton,
              !message.trim() && styles.sendDisabled,
              pressed && message.trim() && styles.sendPressed,
            ]}
          >
            <Text style={styles.sendIcon}>↑</Text>
          </Pressable>
        </View>

        <Text style={styles.disclaimer}>
          Maya provides general health information and is not a substitute for
          professional medical care.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scroll: {
    flex: 1,
  },

  content: {
    paddingHorizontal: spacing.xxl,
    paddingTop: 24,
    paddingBottom: 30,
  },

  /* Header */

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 26,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.8,
    color: colors.mutedForeground,
    marginBottom: 8,
  },

  title: {
    fontFamily: "Georgia",
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.8,
    color: colors.foreground,
  },

  subtitle: {
    maxWidth: 280,
    marginTop: 7,
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedForeground,
  },

  mayaMark: {
    width: 54,
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },

  mayaInner: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  mayaDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: "#D9EEE6",
  },

  /* Hero */

  hero: {
    minHeight: 235,
    overflow: "hidden",
    position: "relative",
    borderRadius: radius.card,
    backgroundColor: colors.hero,
    padding: 22,
    marginBottom: 28,
  },

  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    position: "relative",
    zIndex: 2,
  },

  heroIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },

  heroIconText: {
    fontSize: 19,
    color: colors.primary,
  },

  onlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.6)",
  },

  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },

  onlineText: {
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: colors.primary,
  },

  heroTitle: {
    position: "relative",
    zIndex: 2,
    marginTop: 30,
    fontFamily: "Georgia",
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
    color: colors.foreground,
  },

  heroDescription: {
    position: "relative",
    zIndex: 2,
    maxWidth: 310,
    marginTop: 10,
    fontSize: 12,
    lineHeight: 19,
    color: colors.foreground,
    opacity: 0.72,
  },

  heroOrbLarge: {
    position: "absolute",
    width: 210,
    height: 210,
    borderRadius: radius.pill,
    right: -90,
    bottom: -105,
    borderWidth: 1,
    borderColor: "rgba(17,123,104,0.16)",
  },

  heroOrbSmall: {
    position: "absolute",
    width: 125,
    height: 125,
    borderRadius: radius.pill,
    right: -40,
    bottom: -58,
    borderWidth: 1,
    borderColor: "rgba(17,123,104,0.22)",
  },

  /* Suggestions */

  section: {
    marginBottom: 28,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.foreground,
    marginBottom: 12,
  },

  suggestions: {
    gap: 10,
    paddingRight: 20,
  },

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
    maxWidth: 150,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    color: colors.foreground,
  },

  suggestionArrow: {
    alignSelf: "flex-end",
    fontSize: 17,
    color: colors.primary,
  },

  pressed: {
    opacity: 0.7,
  },

  /* Empty State */

  emptyState: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 25,
  },

  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  emptyIconText: {
    fontSize: 20,
    color: colors.primary,
  },

  emptyTitle: {
    fontFamily: "Georgia",
    fontSize: 21,
    color: colors.foreground,
  },

  emptyText: {
    maxWidth: 310,
    marginTop: 7,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: colors.mutedForeground,
  },

  /* Composer */

  composerContainer: {
    paddingHorizontal: spacing.xxl,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 12 : 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: "rgba(246,249,246,0.97)",
  },

  composer: {
    minHeight: 54,
    maxHeight: 130,
    flexDirection: "row",
    alignItems: "flex-end",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    paddingLeft: 15,
    paddingRight: 7,
    paddingVertical: 7,
  },

  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 105,
    paddingTop: 9,
    paddingBottom: 8,
    paddingRight: 10,
    fontSize: 14,
    lineHeight: 20,
    color: colors.foreground,
  },

  sendButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  sendDisabled: {
    opacity: 0.35,
  },

  sendPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },

  sendIcon: {
    fontSize: 21,
    fontWeight: "700",
    color: colors.primaryForeground,
    marginTop: -2,
  },

  disclaimer: {
    textAlign: "center",
    marginTop: 7,
    fontSize: 9,
    lineHeight: 13,
    color: colors.mutedForeground,
  },
});
