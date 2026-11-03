import { reportTitle } from "@/services/report-title";
import { useRouter } from "expo-router";
import { reportError } from "@/services/report-error";
import {
  ReportUploadPanel,
  ReportSearch,
  ReportsEmpty,
} from "@/components/report-library";
import { ReportReader, ReportRow } from "@/components/report-reader";
import { queryClient } from "@/lib/query-client";
import { useCustomerSession } from "@/lib/session-store";
import { useRef, useState } from "react";
import { randomUUID as cryptoId } from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import {
  chooseReport,
  uploadReport,
  discardReport,
} from "@/services/report.service";
import { useLanguage } from "@/lib/language-context";
import { Alert, Platform } from "react-native";
import { PortalPage, Action, portalStyles as s } from "@/components/portal";
import { LocalizedText as Text } from "@/components/localized-text";
import { getHealthRecords } from "@/services/health.service";
import { useCustomerQuery, refreshCustomerData } from "@/lib/customer-query";
import { Status } from "@/components/ui";
import { SettingsGroup } from "@/components/settings/settings-group";
import type { HealthRecord } from "@/types/auth";
export default function ReportsScreen() {
  const { t: localize } = useLanguage();
  const pendingReport = useRef<{ key: string; requestId: string } | null>(null);
  const member = useCustomerSession((state) => state.user);
  const router = useRouter();
  const [report, setReport] = useState<HealthRecord | null>(null);
  const [uploading, setUploading] = useState(false);
  const [filename, setFilename] = useState("");
  const [uploadStatus, setUploadStatus] = useState("");
  async function upload() {
    setUploading(true);
    setUploadStatus("");
    setFilename("");
    let asset: DocumentPicker.DocumentPickerAsset | null = null;
    try {
      asset = await chooseReport();
      if (!asset) return;
      setFilename(asset.name);
      const key = `${asset.name}:${asset.size}`;
      if (pendingReport.current?.key !== key)
        pendingReport.current = { key, requestId: cryptoId() };
      const record = await uploadReport(
        asset,
        pendingReport.current!.requestId,
      );
      pendingReport.current = null;
      const queryKey = [
        "customer-portal",
        member?.memberId ?? member?.mayaId,
        "records",
      ];
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData<HealthRecord[]>(queryKey, (current = []) => [
        record,
        ...current.filter((item) => item._id !== record._id),
      ]);
      setReport(record);
      setUploadStatus("web-records:report_saved");
      void refreshCustomerData().catch(() => undefined);
    } catch (error) {
      const message = reportError(error);
      if (message === "web-records:upload_conflict")
        pendingReport.current = null;
      setUploadStatus(message);
    } finally {
      if (asset) await discardReport(asset);
      setUploading(false);
    }
  }
  function confirmUpload() {
    if (Platform.OS === "web") {
      if (window.confirm(localize("web-records:report_synthetic")))
        void upload();
      return;
    }
    Alert.alert(
      localize("web-records:upload_report"),
      localize("web-records:report_synthetic"),
      [
        { text: localize("common:cancel"), style: "cancel" },
        {
          text: localize("web-records:upload_report"),
          onPress: () => void upload(),
        },
      ],
    );
  }
  const query = useCustomerQuery("records", getHealthRecords);
  const [search, setSearch] = useState("");
  const filtered = (query.data ?? []).filter(
    (record) =>
      record.type === "report" &&
      [
        reportTitle(record.title),
        record.notes,
        record.extractedText,
        record.hospitalName,
        record.doctorName,
        record.type,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <PortalPage
      title="web-records:reports"
      onRefresh={() => query.refetch()}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/(app)/more")
      }
    >
      <ReportUploadPanel
        uploading={uploading}
        status={uploadStatus}
        filename={filename}
        onUpload={confirmUpload}
      />
      <ReportSearch value={search} onChange={setSearch} />
      {query.isError ? (
        <Text style={s.error}>{"common:retry_error"}</Text>
      ) : null}
      {query.isError && (
        <Action
          label="common:refresh"
          variant="secondary"
          onPress={() => void query.refetch()}
        />
      )}
      {query.isLoading ? <Status label="common:loading" loading /> : null}
      {!query.isLoading && !query.isError && filtered.length === 0 && (
        <ReportsEmpty
          searching={Boolean(search.trim())}
          label={
            search.trim() ? "web-records:no_matches" : "web-records:no_reports"
          }
        />
      )}
      {filtered.length > 0 && (
        <SettingsGroup title="web-records:all_reports">
          {filtered.map((record, index) => (
            <ReportRow
              key={record._id ?? index}
              record={record}
              onPress={() => setReport(record)}
            />
          ))}
        </SettingsGroup>
      )}
      <ReportReader record={report} onClose={() => setReport(null)} />
    </PortalPage>
  );
}
