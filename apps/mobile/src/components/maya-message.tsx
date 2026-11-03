import Markdown, {
  createMarkdownIt,
} from "@ronradtke/react-native-markdown-display";
import { StyleSheet, Text as NativeText, type TextProps } from "react-native";
import { colors } from "@/constants/theme";
import { fontFamilies as themeFonts } from "@mayahealth/theme";
import { useLanguage } from "@/lib/language-context";

const parser = createMarkdownIt({ typographer: false });

// Message content is already authored text, not a translation key.
function MessageText(props: TextProps) {
  return <NativeText {...props} selectable />;
}

export function MayaMessage({ text }: { text: string }) {
  const { language } = useLanguage();
  const fonts = language === "ne" ? themeFonts.devanagari : themeFonts.latin;
  const heading = {
    fontFamily: fonts.semiBold,
    color: colors.text,
    marginTop: 12,
    marginBottom: 6,
  };
  return (
    <Markdown
      markdownit={parser}
      textcomponent={MessageText}
      style={{
        ...styles,
        body: {
          fontFamily: fonts.regular,
          fontSize: 16,
          lineHeight: 26,
          color: colors.text,
        },
        strong: { fontFamily: fonts.bold, fontWeight: "normal" },
        heading1: { ...heading, fontSize: 22, lineHeight: 30 },
        heading2: { ...heading, fontSize: 20, lineHeight: 28 },
        heading3: { ...heading, fontSize: 18, lineHeight: 26 },
        heading4: { ...heading, fontSize: 16, lineHeight: 24 },
        heading5: { ...heading, fontSize: 16, lineHeight: 24 },
        heading6: { ...heading, fontSize: 16, lineHeight: 24 },
      }}
    >
      {text}
    </Markdown>
  );
}
const styles = StyleSheet.create({
  paragraph: { marginTop: 0, marginBottom: 10 },
  link: { color: colors.primary, textDecorationLine: "underline" },
  blockquote: {
    backgroundColor: colors.background,
    borderColor: colors.teal,
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 0,
  },
  hr: {
    backgroundColor: colors.border,
    height: StyleSheet.hairlineWidth,
    marginVertical: 10,
  },
  code_inline: {
    backgroundColor: colors.background,
    color: colors.primary,
    borderColor: colors.border,
    borderRadius: 4,
  },
  code_block: {
    backgroundColor: colors.background,
    color: colors.text,
    borderColor: colors.border,
    borderRadius: 8,
  },
  fence: { borderColor: colors.border, borderRadius: 8 },
  fence_header: {
    backgroundColor: colors.background,
    borderBottomColor: colors.border,
  },
  fence_code: { backgroundColor: colors.background },
  fence_token: { color: colors.text },
  table: { borderColor: colors.border },
  tr: { borderColor: colors.border },
  bullet_list_icon: { marginLeft: 0, marginRight: 8 },
  ordered_list_icon: { marginLeft: 0, marginRight: 8 },
});
