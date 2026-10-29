import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@mayahealth/theme";
import { Action, textStyles } from "./ui";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "./localized-text";

const c = Colors.light;
export function ReportUploadPanel({
  uploading,
  status,
  filename,
  onUpload,
}: {
  uploading: boolean;
  status: string;
  filename: string;
  onUpload: () => void;
}) {
  const success = status === "web-records:report_saved";
  return (
    <View style={styles.upload}>
      <View style={styles.uploadHeading}>
        <View style={styles.uploadIcon}>
          <Ionicons name="cloud-upload-outline" size={28} color={c.accent} />
        </View>
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={styles.uploadTitle}>
            {"web-records:add_report"}
          </Text>
          <Text style={styles.uploadBody}>
            {"web-records:save_text_description"}
          </Text>
        </View>
      </View>
      <Action
        label={
          uploading
            ? "web-records:extracting_report"
            : "web-records:choose_file"
        }
        onPress={onUpload}
        loading={uploading}
      />
      <Text style={styles.uploadCaption}>{"web-records:format_limits"}</Text>
      <View style={styles.sample}>
        <Ionicons
          name="information-circle-outline"
          size={18}
          color={c.textOnNavy}
        />
        <Text style={styles.sampleText}>{"web-records:sample_only"}</Text>
      </View>
      {uploading || status ? (
        <View
          accessibilityLiveRegion="polite"
          accessibilityRole={!uploading && !success ? "alert" : undefined}
          style={[styles.notice, !uploading && !success && styles.errorNotice]}
        >
          {uploading ? (
            <ActivityIndicator color={c.primary} />
          ) : (
            <Ionicons
              name={
                success ? "checkmark-circle-outline" : "alert-circle-outline"
              }
              size={22}
              color={success ? c.success : c.error}
            />
          )}
          <View style={styles.flex}>
            <Text style={textStyles.label}>
              {uploading ? "web-records:extracting_report" : status}
            </Text>
            {uploading && !!filename && (
              <Text numberOfLines={2} style={textStyles.supporting}>
                {filename}
              </Text>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}
export function ReportSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.search}>
      <Ionicons name="search-outline" size={21} color={c.textSecondary} />
      <TextInput
        accessibilityLabel="web-records:search_reports"
        placeholder="web-records:search_reports"
        value={value}
        onChangeText={onChange}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.searchInput}
      />
    </View>
  );
}
export function ReportsEmpty({
  label,
  searching,
}: {
  label: string;
  searching: boolean;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons
          name={searching ? "search-outline" : "documents-outline"}
          size={34}
          color={c.primary}
        />
      </View>
      <Text style={styles.emptyTitle}>
        {searching
          ? "web-records:nothing_found"
          : "web-records:your_report_space"}
      </Text>
      <Text style={styles.emptyBody}>{label}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  upload: {
    backgroundColor: c.primary,
    borderRadius: 22,
    padding: 22,
    gap: 16,
  },
  uploadHeading: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  uploadIcon: { paddingTop: 3 },
  uploadTitle: {
    ...textStyles.heading,
    color: c.textOnNavy,
    fontSize: 24,
    lineHeight: 32,
  },
  uploadBody: { ...textStyles.body, color: c.textOnNavy, lineHeight: 24 },
  uploadCaption: {
    ...textStyles.supporting,
    color: c.textOnNavy,
    textAlign: "center",
  },
  sample: {
    borderTopWidth: 1,
    borderColor: c.tabBarInactive,
    paddingTop: 14,
    flexDirection: "row",
    gap: 8,
  },
  sampleText: { ...textStyles.supporting, color: c.textOnNavy, flex: 1 },
  notice: {
    backgroundColor: c.surface,
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  errorNotice: { backgroundColor: c.errorSoft },
  search: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  searchInput: {
    ...textStyles.body,
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingVertical: 12,
  },
  empty: {
    paddingHorizontal: 20,
    paddingVertical: 32,
    alignItems: "center",
    gap: 12,
  },
  emptyIcon: {
    backgroundColor: c.infoSoft,
    width: 76,
    height: 76,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  emptyTitle: { ...textStyles.heading, textAlign: "center" },
  emptyBody: { ...textStyles.supporting, textAlign: "center", maxWidth: 280 },
});
