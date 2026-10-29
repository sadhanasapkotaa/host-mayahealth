import { useRef, type ComponentRef } from "react";
import { Redirect } from "expo-router";
import {
  ScrollView,
  Text as NativeText,
  TextInput as NativeInput,
  View,
} from "react-native";
import { LocalizedText, LocalizedTextInput } from "@/components/localized-text";
import { LanguageToggle } from "@/components/language-toggle";
import { useLanguage } from "@/lib/language-context";
import { Colors, fontFamilies } from "@mayahealth/theme";
import { SafeAreaView } from "react-native-safe-area-context";

const samples = [
  "नमस्ते",
  "विद्यार्थी",
  "शिक्षा",
  "हिँड्नुहोस्",
  "नेपाली भाषा",
  "कृपया आफ्नो नाम लेख्नुहोस्",
  "दर्ता गर्नुहोस्",
  "किँ",
];

function Preview() {
  const { language } = useLanguage();
  const previousInput = useRef<ComponentRef<typeof NativeInput> | null>(null);
  const palette = Colors.light;
  const sampleStyle = { fontSize: 16, lineHeight: 24, color: palette.text };
  const inputStyle = {
    minHeight: 58,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: 12,
    color: palette.text,
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        <LanguageToggle tone="default" />
        <NativeText style={sampleStyle}>
          Native comparison · {language}
        </NativeText>
        {samples.map((sample) => (
          <View
            key={sample}
            style={{ borderWidth: 1, borderColor: palette.border }}
          >
            <NativeText
              style={{
                ...sampleStyle,
                fontFamily: fontFamilies.devanagari.regular,
              }}
            >
              {sample}
            </NativeText>
            <LocalizedText
              style={sampleStyle}
              onLayout={({ nativeEvent }) =>
                console.info(
                  "typography-layout",
                  language,
                  sample,
                  nativeEvent.layout,
                )
              }
              onTextLayout={({ nativeEvent }) =>
                console.info(
                  "typography-lines",
                  language,
                  sample,
                  nativeEvent.lines,
                )
              }
            >
              {sample}
            </LocalizedText>
          </View>
        ))}
        <LocalizedTextInput
          ref={(node) => {
            if (node) {
              console.info(
                "typography-input-instance",
                previousInput.current === null ||
                  previousInput.current === node,
              );
              previousInput.current = node;
            }
          }}
          defaultValue="Maya विद्यार्थी 123"
          style={inputStyle}
          onSelectionChange={({ nativeEvent }) =>
            console.info("typography-selection", nativeEvent.selection)
          }
        />
        <LocalizedTextInput
          placeholder="कृपया आफ्नो नाम लेख्नुहोस्"
          style={inputStyle}
        />
        <LocalizedTextInput
          defaultValue={samples.join("\n")}
          multiline
          style={{ ...inputStyle, minHeight: 160, paddingVertical: 12 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

export default function TypographyPreview() {
  return __DEV__ ? <Preview /> : <Redirect href="/" />;
}
