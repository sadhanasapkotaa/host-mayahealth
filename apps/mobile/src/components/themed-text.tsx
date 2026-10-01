import { Platform, StyleSheet, Text, type TextProps } from "react-native";

import { Fonts, ThemeColor, Typography } from "@/constants/theme";
import { brandColors, fontFamilies } from "@mayahealth/theme";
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
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fontFamilies.latin.regular,
  },
  smallBold: {
    ...Typography.latin.caption,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fontFamilies.latin.bold,
    fontWeight: "700",
  },
  default: {
    ...Typography.latin.body,
    fontWeight: "400",

    fontFamily: fontFamilies.latin.regular,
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
    fontSize: 14,

    fontFamily: fontFamilies.latin.regular,
  },
  linkPrimary: {
    ...Typography.latin.caption,
    lineHeight: 30,
    fontSize: 14,
    color: brandColors.teal,

    fontFamily: fontFamilies.latin.regular,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
