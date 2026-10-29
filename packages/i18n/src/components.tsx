import { Children, forwardRef, useState, type ComponentRef } from "react";
import {
  Platform,
  StyleSheet,
  Pressable as NativePressable,
  Text as NativeText,
  TextInput as NativeTextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type TextProps,
} from "react-native";
import { Colors, fontFamilies } from "@mayahealth/theme";
import { semanticColors } from "@mayahealth/theme/tokens";
import {
  hasDevanagari,
  resolveLocalizedStyle,
  textLayoutKey,
} from "./typography";
import type { AppLanguage } from "./language";

export type UseLanguageFn = () => {
  language: AppLanguage;
  isReady: boolean;
  setLanguage: (l: AppLanguage) => void;
  t: (text: string) => string;
};

const palette = Colors.light;

export function createLocalizedComponents(useLanguage: UseLanguageFn) {
  const LocalizedText = forwardRef<ComponentRef<typeof NativeText>, TextProps>(
    function LocalizedText(
      { children, accessibilityLabel, accessibilityHint, style, ...props },
      ref,
    ) {
      const { language, t } = useLanguage();
      const localizedChildren = Children.map(children, (child) =>
        typeof child === "string" ? t(child) : child,
      );
      const flatStyle = StyleSheet.flatten(style);

      const isDevanagari =
        language === "ne" || hasDevanagari(localizedChildren);
      const resolvedStyle = resolveLocalizedStyle(
        flatStyle,
        fontFamilies.devanagari,
        Platform.OS,
        isDevanagari,
      );

      return (
        <NativeText
          textBreakStrategy={props.textBreakStrategy ?? "simple"}
          {...props}
          ref={ref}
          key={textLayoutKey(resolvedStyle, Platform.OS)}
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
          style={resolvedStyle}
        >
          {localizedChildren}
        </NativeText>
      );
    },
  );

  const LocalizedTextInput = forwardRef<
    ComponentRef<typeof NativeTextInput>,
    TextInputProps
  >(function LocalizedTextInput(
    { accessibilityLabel, accessibilityHint, placeholder, style, ...props },
    ref,
  ) {
    const { language, t } = useLanguage();
    const flatStyle = StyleSheet.flatten(style);

    const [uncontrolledValue, setUncontrolledValue] = useState(
      props.defaultValue ?? "",
    );
    const localizedPlaceholder =
      typeof placeholder === "string" ? t(placeholder) : placeholder;
    const isDevanagari =
      language === "ne" ||
      hasDevanagari(localizedPlaceholder) ||
      hasDevanagari(props.value ?? uncontrolledValue);
    const inputStyle = resolveLocalizedStyle(
      flatStyle,
      fontFamilies.devanagari,
      Platform.OS,
      isDevanagari,
      true,
      props.multiline,
    );

    return (
      <NativeTextInput
        textAlignVertical={
          props.textAlignVertical ?? (props.multiline ? "top" : "center")
        }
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
        onChangeText={(value) => {
          if (props.value === undefined) setUncontrolledValue(value);
          props.onChangeText?.(value);
        }}
        style={inputStyle}
      />
    );
  });

  const LocalizedPressable = forwardRef<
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

  function LanguageToggle({
    tone = "inverse",
  }: {
    tone?: "inverse" | "default";
  }) {
    const { language, setLanguage, t } = useLanguage();

    return (
      <View
        accessibilityLabel={t("common:appLanguage")}
        style={[styles.container, tone === "default" && styles.lightContainer]}
        accessibilityRole="radiogroup"
      >
        {(
          [
            ["en", "common:english", "common:useEnglish"],
            ["ne", "common:nepali", "common:useNepali"],
          ] as const
        ).map(([value, label, accessibilityLabel]) => (
          <LocalizedPressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: language === value }}
            accessibilityLabel={accessibilityLabel}
            onPress={() => setLanguage(value as AppLanguage)}
            style={[
              styles.option,
              tone === "default" && styles.lightOption,
              language === value && styles.selected,
              language === value && tone === "default" && styles.lightSelected,
            ]}
          >
            <LocalizedText
              style={[
                styles.label,
                tone === "default" && styles.lightLabel,
                language === value && styles.selectedLabel,
                language === value &&
                  tone === "default" &&
                  styles.lightSelectedLabel,
              ]}
            >
              {label}
            </LocalizedText>
          </LocalizedPressable>
        ))}
      </View>
    );
  }

  return {
    LocalizedText,
    LocalizedTextInput,
    LocalizedPressable,
    LanguageToggle,
  };
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignSelf: "flex-start",
    padding: 3,
    borderRadius: 999,
    backgroundColor: semanticColors["toggle-surface"],
    borderWidth: 1,
    borderColor: semanticColors["toggle-border"],
  },
  option: {
    minWidth: 56,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  selected: { backgroundColor: palette.cream },
  lightContainer: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  },
  lightOption: { minWidth: 56 },
  lightSelected: { backgroundColor: palette.navy },
  label: {
    color: palette.cream,
    fontSize: 13,
    fontWeight: "700",
  },
  selectedLabel: { color: palette.navy },
  lightLabel: { color: palette.navy },
  lightSelectedLabel: { color: palette.cream },
});
