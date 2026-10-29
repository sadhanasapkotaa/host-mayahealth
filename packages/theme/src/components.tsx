import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Colors, fontFamilies, radius, reviewColors } from "./tokens";

const palette = Colors.light;
export type ButtonVariant = "primary" | "secondary" | "destructive";

/** Labels are supplied by the app so localization stays at the app boundary. */
export function Button({
  children,
  variant = "primary",
  compact = false,
  loading = false,
  disabled = false,
  style,
  ...props
}: Omit<PressableProps, "children"> & {
  children: ReactNode;
  variant?: ButtonVariant;
  compact?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      {...props}
      accessibilityRole={props.accessibilityRole ?? "button"}
      accessibilityState={{
        ...props.accessibilityState,
        disabled: disabled || loading,
        busy: loading,
      }}
      disabled={disabled || loading}
      style={(state) => [
        uiStyles.button,
        buttonStyles[variant],
        compact && uiStyles.compactButton,
        state.pressed && uiStyles.pressed,
        (disabled || loading) && uiStyles.disabled,
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {loading && (
        <ActivityIndicator
          color={variant === "destructive" ? palette.textOnNavy : palette.text}
        />
      )}
      {children}
    </Pressable>
  );
}

export function Screen({
  children,
  fullBleed = false,
  tone = "brand",
}: {
  children: ReactNode;
  fullBleed?: boolean;
  tone?: "brand" | "light";
}) {
  return (
    <View
      style={[
        uiStyles.screen,
        tone === "light" && uiStyles.lightScreen,
        !fullBleed && uiStyles.screenPadding,
      ]}
    >
      {children}
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[uiStyles.card, style]}>{children}</View>;
}

export const textStyles = StyleSheet.create({
  title: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 30,
    lineHeight: 38,
    color: palette.text,
  },
  heading: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 20,
    lineHeight: 28,
    color: palette.text,
  },
  body: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 16,
    lineHeight: 24,
    color: palette.text,
  },
  label: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: palette.text,
  },
  supporting: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 14,
    lineHeight: 21,
    color: palette.textSecondary,
  },
  button: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 16,
    lineHeight: 24,
    color: palette.text,
    textAlign: "center",
    flexShrink: 1,
  },
  destructiveButton: { color: palette.textOnNavy },
});

export const uiStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.header },
  lightScreen: { backgroundColor: palette.background },
  screenPadding: { paddingHorizontal: 16, paddingTop: 12 },
  card: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.lg,
    padding: 20,
    gap: 16,
  },
  button: {
    minHeight: 48,
    maxWidth: "100%",
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  compactButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignSelf: "flex-start",
  },
  iconButton: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: reviewColors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.76 },
  disabled: { opacity: 0.5 },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: reviewColors.inputBorder,
    borderRadius: radius.md,
    ...textStyles.body,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  detail: {
    gap: 4,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: palette.borderSubtle,
  },
  notice: {
    borderRadius: radius.md,
    padding: 16,
    backgroundColor: palette.backgroundElement,
    gap: 8,
  },
  error: {
    backgroundColor: palette.errorSoft,
    borderWidth: 1,
    borderColor: palette.error,
    borderRadius: radius.md,
    padding: 12,
    color: palette.error,
  },
  section: { gap: 12 },
  divider: { height: 1, backgroundColor: palette.borderSubtle },
});

const buttonStyles = StyleSheet.create({
  primary: { backgroundColor: palette.accent, borderColor: palette.accent },
  secondary: {
    backgroundColor: palette.surface,
    borderColor: reviewColors.inputBorder,
  },
  destructive: { backgroundColor: palette.error, borderColor: palette.error },
});
