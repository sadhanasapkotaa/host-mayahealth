import { reportTitle } from "@/services/report-title";
import { NavigationHeader } from "./navigation-header";
import { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  View,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors, fontFamilies } from "@mayahealth/theme";
import { textStyles } from "./ui";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from "./localized-text";
import { useLanguage } from "@/lib/language-context";
import type { HealthRecord } from "@/types/auth";

const colors = Colors.light;
function useReportLabels(record: HealthRecord) {
  const { language, t } = useLanguage();
  const title =
    record.title === "Uploaded report"
      ? t("web-records:uploaded_report")
      : reportTitle(record.title);
  const date = new Date(record.createdAt ?? record.recordDate ?? "");
  const uploaded = Number.isNaN(date.getTime())
    ? ""
    : `${t("web-records:uploaded")} ${date.toLocaleDateString(language === "ne" ? "ne-NP" : "en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
  return { title, uploaded };
}
export function ReportRow({
  record,
  onPress,
}: {
  record: HealthRecord;
  onPress: () => void;
}) {
  const { title, uploaded } = useReportLabels(record);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${uploaded}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && { opacity: 0.76 },
        focused && styles.focus,
      ]}
    >
      <View style={styles.document}>
        <Ionicons
          name="document-text-outline"
          size={22}
          color={colors.primary}
        />
      </View>
      <View style={styles.rowText}>
        <NativeText style={textStyles.label}>{title}</NativeText>
        {!!uploaded && <Text style={textStyles.supporting}>{uploaded}</Text>}
        {!!record.extractedText && (
          <NativeText numberOfLines={2} style={styles.preview}>
            {record.extractedText.replace(/\s+/g, " ").trim()}
          </NativeText>
        )}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.primary} />
    </Pressable>
  );
}
export function ReportReader({
  record,
  onClose,
}: {
  record: HealthRecord | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!record || Platform.OS !== "web") return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [record, onClose]);
  return (
    <Modal
      visible={Boolean(record)}
      presentationStyle="fullScreen"
      animationType="none"
      onRequestClose={onClose}
    >
      {record && (
        <SafeAreaProvider>
          <ReaderContent record={record} onClose={onClose} />
        </SafeAreaProvider>
      )}
    </Modal>
  );
}
function ReaderContent({
  record,
  onClose,
}: {
  record: HealthRecord;
  onClose: () => void;
}) {
  const { title, uploaded } = useReportLabels(record);
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
      accessibilityViewIsModal
    >
      <View style={styles.toolbar}>
        <NavigationHeader title="web-records:reports" onBack={onClose} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons
              name="document-text-outline"
              size={28}
              color={colors.primary}
            />
          </View>
          <View style={styles.heroCopy}>
            <NativeText
              accessibilityRole="header"
              style={styles.heroTitle}
              numberOfLines={3}
            >
              {title}
            </NativeText>
            {!!uploaded && <Text style={styles.heroMeta}>{uploaded}</Text>}
          </View>
        </View>
        <View style={styles.badge}>
          <Ionicons
            name="information-circle-outline"
            size={16}
            color={colors.textSecondary}
          />
          <Text style={styles.badgeText}>{"web-records:text_only"}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.sectionLabel}>
          {"web-records:report_text"}
        </Text>
        <View style={styles.paper}>
          <ReportText text={record.extractedText ?? ""} />
          {!record.extractedText && (
            <Text style={textStyles.supporting}>{"web-records:no_text"}</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
// Layout is based only on explicit separators in the transcription.
// No values, headings, units, or clinical meaning are inferred.
function ReportText({ text }: { text: string }) {
  const sourceStyle = /[\u0900-\u097f]/.test(text)
    ? { fontFamily: fontFamilies.devanagari.regular }
    : undefined;
  const blocks = text.split(/\n\s*\n/);
  // Avoid mounting thousands of views for unusually long transcriptions.
  if (blocks.length > 300)
    return (
      <NativeText
        selectable
        style={[textStyles.body, styles.reportText, sourceStyle]}
      >
        {text}
      </NativeText>
    );
  return (
    <View style={{ gap: 24 }}>
      {blocks.map((block, index) => {
        if (!block.includes("\t") || block.split("\n").length > 200)
          return (
            <NativeText
              key={index}
              selectable
              style={[textStyles.body, styles.reportText, sourceStyle]}
            >
              {block}
            </NativeText>
          );
        return (
          <View key={index} style={{ gap: 8 }}>
            <Text style={textStyles.supporting}>
              {"web-records:scroll_columns"}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              nestedScrollEnabled
              style={styles.table}
            >
              <View>
                {block.split("\n").map((line, row) => (
                  <View key={row} style={styles.tableRow}>
                    {line.split("\t").map((cell, column) => (
                      <NativeText
                        key={column}
                        selectable
                        style={[textStyles.body, styles.tableCell, sourceStyle]}
                      >
                        {cell}
                      </NativeText>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  toolbar: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  content: {
    padding: 20,
    paddingBottom: 48,
    gap: 12,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.successSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCopy: { flex: 1, minWidth: 0, gap: 4 },
  heroTitle: {
    ...textStyles.heading,
    fontSize: 19,
    lineHeight: 26,
  },
  heroMeta: { ...textStyles.supporting, fontSize: 13, lineHeight: 19 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.backgroundElement,
  },
  badgeText: { ...textStyles.supporting, fontSize: 12, lineHeight: 17 },
  sectionLabel: {
    marginTop: 8,
    marginLeft: 6,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  paper: {
    padding: 18,
    gap: 20,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  table: { borderWidth: 1, borderColor: colors.border, borderRadius: 8 },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  tableCell: { width: 140, padding: 12, lineHeight: 26 },
  reportText: { lineHeight: 28, flexShrink: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    minHeight: 72,
  },
  preview: { ...textStyles.supporting, lineHeight: 21, marginTop: 4 },
  rowText: { flex: 1, gap: 4 },
  document: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.successSoft,
  },
  focus: { outlineWidth: 2, outlineColor: colors.teal, outlineOffset: -2 },
});
