import { forwardRef, type ComponentRef } from "react";
import {
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextProps,
  type TextInputProps,
} from "react-native";
import { textStyles } from "@mayahealth/theme/components";
import {
  LocalizedText as LanguageText,
  LocalizedTextInput as LanguageInput,
} from "@/lib/language-context";
export { LocalizedPressable } from "@/lib/language-context";

export const LocalizedText = forwardRef<
  ComponentRef<typeof NativeText>,
  TextProps
>(function LocalizedText({ style, ...props }, ref) {
  const resolved = StyleSheet.flatten(style);
  const lineHeight =
    resolved?.lineHeight ?? Math.ceil((resolved?.fontSize ?? 16) * 1.5);
  return (
    <LanguageText
      {...props}
      ref={ref}
      style={[textStyles.body, { lineHeight }, style]}
    />
  );
});
export const LocalizedTextInput = forwardRef<
  ComponentRef<typeof NativeTextInput>,
  TextInputProps
>(function LocalizedTextInput({ style, ...props }, ref) {
  return (
    <LanguageInput {...props} ref={ref} style={[textStyles.body, style]} />
  );
});
