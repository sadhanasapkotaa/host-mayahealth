import { Children, forwardRef, type ComponentRef, type ReactNode } from "react";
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
  type TextStyle,
} from "react-native";
import { Colors, fontFamilies } from "@mayahealth/theme";
import { semanticColors } from "@mayahealth/theme/tokens";
import type { AppLanguage } from "./language";

export type UseLanguageFn = () => {
  language: AppLanguage;
  isReady: boolean;
  setLanguage: (l: AppLanguage) => void;
  t: (text: string) => string;
};

const palette = Colors.light;

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

function hasDevanagari(node: ReactNode): boolean {
  if (typeof node === "string") return DEVANAGARI_REGEX.test(node);
  if (typeof node === "number") return false;
  if (Array.isArray(node)) return node.some(hasDevanagari);
  return false;
}

function devanagariFamily(style: TextStyle | null | undefined) {
  const weight = style?.fontWeight;
  const isBold =
    style?.fontFamily?.toLowerCase().includes("bold") ||
    style?.fontFamily?.toLowerCase().includes("semibold") ||
    weight === "bold" ||
    (typeof weight === "string" && Number(weight) >= 600) ||
    (typeof weight === "number" && weight >= 600);
  return isBold
    ? fontFamilies.devanagari.bold
    : fontFamilies.devanagari.regular;
}

function devanagariLineHeight(
  flatStyle: TextStyle | null | undefined,
): number | undefined {
  if (!flatStyle?.lineHeight) return undefined;
  const fontSize = flatStyle.fontSize || 14;
  const minByFontSize =
    fontSize <= 14
      ? Math.round(fontSize * 1.65)
      : fontSize <= 20
        ? Math.round(fontSize * 1.5)
        : Math.round(fontSize * 1.35);

  const scaledLineHeight = Math.round(flatStyle.lineHeight * 1.22);
  return Math.max(flatStyle.lineHeight, scaledLineHeight, minByFontSize);
}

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
        language === "ne" ||
        Children.toArray(children).some(hasDevanagari) ||
        (typeof accessibilityLabel === "string" &&
          DEVANAGARI_REGEX.test(accessibilityLabel));

      const devanagariStyle: TextStyle | null = isDevanagari
        ? {
            fontFamily: devanagariFamily(flatStyle),
            textTransform: "none",
            letterSpacing: 0,
            ...(flatStyle?.lineHeight
              ? { lineHeight: devanagariLineHeight(flatStyle) }
              : {}),
            ...(Platform.OS === "android" ? { includeFontPadding: true } : {}),
          }
        : null;

      return (
        <NativeText
          textBreakStrategy={props.textBreakStrategy ?? "simple"}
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
          style={[style, devanagariStyle]}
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

    const isDevanagari =
      language === "ne" ||
      (typeof placeholder === "string" && DEVANAGARI_REGEX.test(placeholder)) ||
      (typeof props.value === "string" && DEVANAGARI_REGEX.test(props.value));

    const devanagariStyle: TextStyle | null = isDevanagari
      ? {
          fontFamily: devanagariFamily(flatStyle),
          textTransform: "none",
          letterSpacing: 0,
        }
      : null;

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
        style={[style, devanagariStyle]}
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
