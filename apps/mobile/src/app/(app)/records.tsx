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
    <PortalPage title="common:health_records">
      <VitalsPanel />
      <Input label="common:search" value={search} onChangeText={setSearch} />
      <Action label="common:check_in" onPress={checkIn} disabled={busy} />
      {error || query.isError ? (
        <Text style={s.error}>{error || "common:retry_error"}</Text>
      ) : null}
      <Action
        label="common:refresh"
        onPress={() => {
          void query.refetch();
        }}
      />
      {query.isLoading ? <Text>{"common:loading"}</Text> : null}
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
            style={s.card}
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
                {[
                  record.hospitalName,
                  record.doctorName,
                  record.notes,
                  record.diagnosticNotes,
                  record.prescriptionNotes,
                  record.systolic !== undefined &&
                  record.diastolic !== undefined
                    ? `${record.systolic}/${record.diastolic} mmHg`
                    : undefined,
                  record.pulse !== undefined
                    ? `${record.pulse} bpm`
                    : undefined,
                  record.randomBloodSugar !== undefined
                    ? `${record.randomBloodSugar} mg/dL`
                    : undefined,
                  record.spo2 !== undefined ? `${record.spo2}%` : undefined,
                  record.weight !== undefined
                    ? `${record.weight} kg`
                    : undefined,
                ]
                  .filter(Boolean)
                  .map((value, i) => (
                    <Text key={i} style={s.text}>
                      {value}
                    </Text>
                  ))}
              </View>
            ) : null}
          </Pressable>
        ))}
    </PortalPage>
  );
}
