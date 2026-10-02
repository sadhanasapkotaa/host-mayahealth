import { Children, forwardRef, type ComponentRef } from "react";
import {
  StyleSheet,
  Pressable as NativePressable,
  Text as NativeText,
  TextInput as NativeTextInput,
  type PressableProps,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from "react-native";
import { useLanguage } from "@/lib/language-context";
import { fontFamilies } from "@mayahealth/theme";

const devanagariRegular = fontFamilies.devanagari.regular;
const devanagariBold = fontFamilies.devanagari.bold;

function devanagariFamily(style: TextStyle | undefined) {
  const weight = style?.fontWeight;
  const isBold =
    style?.fontFamily?.toLowerCase().includes("bold") ||
    style?.fontFamily?.toLowerCase().includes("semibold") ||
    weight === "bold" ||
    (typeof weight === "string" && Number(weight) >= 600) ||
    (typeof weight === "number" && weight >= 600);
  return isBold ? devanagariBold : devanagariRegular;
}

export const LocalizedText = forwardRef<
  ComponentRef<typeof NativeText>,
  TextProps
>(function LocalizedText(
  { children, accessibilityLabel, accessibilityHint, style, ...props },
  ref,
) {
  const { language, t } = useLanguage();
  const localizedChildren = Children.map(children, (child) =>
    typeof child === "string" ? t(child) : child,
  );
  const flatStyle = StyleSheet.flatten(style);

  return (
    <NativeText
      {...props}
      ref={ref}
      accessibilityLabel={
        typeof accessibilityLabel === "string"
          ? t(accessibilityLabel)
          : accessibilityLabel
      }
      accessibilityHint={
        typeof accessibilityHint === "string"
          ? t(accessibilityHint)
          : accessibilityHint
      }
      style={[
        style,
        language === "ne" && { fontFamily: devanagariFamily(flatStyle) },
      ]}
    >
      {localizedChildren}
    </NativeText>
  );
});

export const LocalizedTextInput = forwardRef<
  ComponentRef<typeof NativeTextInput>,
  TextInputProps
>(function LocalizedTextInput(
  { accessibilityLabel, accessibilityHint, placeholder, style, ...props },
  ref,
) {
  const { language, t } = useLanguage();
  const flatStyle = StyleSheet.flatten(style);

  return (
    <NativeTextInput
      {...props}
      ref={ref}
      accessibilityLabel={
        typeof accessibilityLabel === "string"
          ? t(accessibilityLabel)
          : accessibilityLabel
      }
      accessibilityHint={
        typeof accessibilityHint === "string"
          ? t(accessibilityHint)
          : accessibilityHint
      }
      placeholder={
        typeof placeholder === "string" ? t(placeholder) : placeholder
      }
      style={[
        style,
        language === "ne" && { fontFamily: devanagariFamily(flatStyle) },
      ]}
    />
  );
});

export const LocalizedPressable = forwardRef<
  ComponentRef<typeof NativePressable>,
  PressableProps
>(function LocalizedPressable(
  { accessibilityLabel, accessibilityHint, ...props },
  ref,
) {
  const { t } = useLanguage();
  return (
    <NativePressable
      {...props}
      ref={ref}
      accessibilityLabel={
        typeof accessibilityLabel === "string"
          ? t(accessibilityLabel)
          : accessibilityLabel
      }
      accessibilityHint={
        typeof accessibilityHint === "string"
          ? t(accessibilityHint)
          : accessibilityHint
      }
    />
  );
});
