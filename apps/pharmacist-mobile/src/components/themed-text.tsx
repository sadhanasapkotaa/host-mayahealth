import { LocalizedText as Text } from "@/components/localized-text";
import { fontFamilies } from "@mayahealth/theme";
import { Platform, StyleSheet, type TextProps } from "react-native";

import { Fonts, Palette, ThemeColor, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export type ThemedTextProps = TextProps & {
  type?:
    | "default"
    | "title"
    | "small"
    | "smallBold"
    | "subtitle"
    | "link"
    | "linkPrimary"
    | "code";
  themeColor?: ThemeColor;
};

export function ThemedText({
  style,
  type = "default",
  themeColor,
  ...rest
}: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[
        { color: theme[themeColor ?? "text"] },
        type === "default" && styles.default,
        type === "title" && styles.title,
        type === "small" && styles.small,
        type === "smallBold" && styles.smallBold,
        type === "subtitle" && styles.subtitle,
        type === "link" && styles.link,
        type === "linkPrimary" && styles.linkPrimary,
        type === "code" && styles.code,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  small: {
    ...Typography.latin.caption,
  },
  smallBold: {
    ...Typography.latin.caption,
    fontWeight: "700",

    fontFamily: fontFamilies.latin.bold,
  },
  default: {
    ...Typography.latin.body,
  },
  title: {
    ...Typography.latin.h1,
  },
  subtitle: {
    ...Typography.latin.h2,
  },
  link: {
    ...Typography.latin.caption,
    lineHeight: 30,
  },
  linkPrimary: {
    ...Typography.latin.caption,
    lineHeight: 30,
    color: Palette.teal,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
