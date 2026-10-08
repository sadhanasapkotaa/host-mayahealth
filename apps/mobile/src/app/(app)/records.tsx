import { useRef, useState } from "react";
import { randomUUID as cryptoId } from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import {
  chooseReport,
  uploadReport,
  discardReport,
} from "@/services/report.service";
import { useLanguage } from "@/lib/language-context";
import { Alert, Platform, Text as NativeText, View } from "react-native";
import {
  PortalPage,
  Action,
  Input,
  portalStyles as s,
} from "@/components/portal";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from "@/components/localized-text";
import { VitalsPanel } from "@/components/vitals-panel";
import {
  getHealthRecords,
  createHealthRecord,
} from "@/services/health.service";
import { useCustomerQuery, refreshCustomerData } from "@/lib/customer-query";
import { Detail, SectionHeading, Status } from "@/components/ui";
import type { HealthRecord } from "@/types/auth";
export default function RecordsScreen() {
  const { t: localize } = useLanguage();
  const pendingReport = useRef<{ key: string; requestId: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  async function upload() {
    setUploading(true);
    setUploadStatus("");
    let asset: DocumentPicker.DocumentPickerAsset | null = null;
    try {
      asset = await chooseReport();
      if (!asset) return;
      const key = `${asset.name}:${asset.size}`;
      if (pendingReport.current?.key !== key)
        pendingReport.current = { key, requestId: cryptoId() };
      const record = await uploadReport(
        asset,
        pendingReport.current!.requestId,
      );
      pendingReport.current = null;
      setSelected(record);
      setUploadStatus("web-records:report_saved");
      await refreshCustomerData();
    } catch (error) {
      setUploadStatus(
        error instanceof Error &&
          error.message === "web-records:report_too_large"
          ? error.message
          : "web-records:report_failed",
      );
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
  const [selected, setSelected] = useState<HealthRecord | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function checkIn() {
    setBusy(true);
    try {
      await createHealthRecord({
        title: "Daily check-in",
        type: "check-in",
        recordDate: new Date().toISOString(),
      });
      await refreshCustomerData();
      setError("");
    } catch {
      setError("common:retry_error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <PortalPage title="common:health_records" onRefresh={() => query.refetch()}>
      <VitalsPanel />
      <Action
        label={
          uploading
            ? "web-records:extracting_report"
            : "web-records:upload_report"
        }
        onPress={confirmUpload}
        disabled={uploading}
      />
      <Text style={s.muted}>{"web-records:report_limits"}</Text>
      {uploadStatus ? (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {uploadStatus}
        </Text>
      ) : null}
      <Input label="common:search" value={search} onChangeText={setSearch} />
      <Action label="common:check_in" onPress={checkIn} disabled={busy} />
      {error || query.isError ? (
        <Text style={s.error}>{error || "common:retry_error"}</Text>
      ) : null}
      {query.isLoading ? <Status label="common:loading" loading /> : null}
      <SectionHeading>{"common:health_records"}</SectionHeading>
      {!query.isLoading &&
      !query.isError &&
      query.data?.filter((record) =>
        [
          record.title,
          record.notes,
          record.extractedText,
          record.hospitalName,
          record.doctorName,
          record.type,
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ).length === 0 ? (
        <Status label="common:empty" />
      ) : null}
      {(query.data ?? [])
        .filter((record) =>
          [
            record.title,
            record.notes,
            record.extractedText,
            record.hospitalName,
            record.doctorName,
            record.type,
          ]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
        )
        .map((record, index) => (
          <Pressable
            key={record._id ?? index}
            accessibilityRole="button"
            accessibilityState={{ expanded: selected?._id === record._id }}
            style={({ pressed }) => [s.card, pressed && { opacity: 0.76 }]}
            onPress={() =>
              setSelected(selected?._id === record._id ? null : record)
            }
          >
            <Text style={s.label}>{record.title}</Text>
            <Text style={s.muted}>
              {record.type} ·{" "}
              {record.recordDate
                ? new Date(record.recordDate).toLocaleDateString()
                : ""}
            </Text>
            {selected?._id === record._id ? (
              <View style={{ gap: 8 }}>
                <SectionHeading>{"common:record_details"}</SectionHeading>
                {record.extractedText ? (
                  <>
                    <SectionHeading>
                      {"web-records:extracted_text"}
                    </SectionHeading>
                    <NativeText style={s.muted} selectable>
                      {record.extractedText}
                    </NativeText>
                  </>
                ) : null}
                <Detail label="common:hospital" value={record.hospitalName} />
                <Detail label="common:doctor" value={record.doctorName} />
                <Detail label="common:notes" value={record.notes} />
                <Detail
                  label="common:diagnostic_notes"
                  value={record.diagnosticNotes}
                />
                <Detail
                  label="common:prescription_notes"
                  value={record.prescriptionNotes}
                />
                <Detail
                  label="common:blood_pressure"
                  value={
                    record.systolic !== undefined &&
                    record.diastolic !== undefined
                      ? `${record.systolic}/${record.diastolic} mmHg`
                      : undefined
                  }
                />
                <Detail
                  label="common:pulse"
                  value={
                    record.pulse !== undefined
                      ? `${record.pulse} bpm`
                      : undefined
                  }
                />
                <Detail
                  label="common:randomBloodSugar"
                  value={
                    record.randomBloodSugar !== undefined
                      ? `${record.randomBloodSugar} mg/dL`
                      : undefined
                  }
                />
                <Detail
                  label="common:spo2"
                  value={
                    record.spo2 !== undefined ? `${record.spo2}%` : undefined
                  }
                />
                <Detail
                  label="common:weight"
                  value={
                    record.weight !== undefined
                      ? `${record.weight} kg`
                      : undefined
                  }
                />
              </View>
            ) : null}
          </Pressable>
        ))}
    </PortalPage>
  );
}
