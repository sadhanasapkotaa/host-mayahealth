import { useState } from "react";
import { View } from "react-native";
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
    <PortalPage
      title="common:health_records"
      actions={
        <Action
          compact
          variant="secondary"
          label="common:refresh"
          onPress={() => {
            void query.refetch();
          }}
        />
      }
    >
      <VitalsPanel />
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
            accessibilityState={{ expanded: selected === record }}
            style={({ pressed }) => [s.card, pressed && { opacity: 0.76 }]}
            onPress={() => setSelected(selected === record ? null : record)}
          >
            <Text style={s.label}>{record.title}</Text>
            <Text style={s.muted}>
              {record.type} ·{" "}
              {record.recordDate
                ? new Date(record.recordDate).toLocaleDateString()
                : ""}
            </Text>
            {selected === record ? (
              <View style={{ gap: 8 }}>
                <SectionHeading>{"common:record_details"}</SectionHeading>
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
