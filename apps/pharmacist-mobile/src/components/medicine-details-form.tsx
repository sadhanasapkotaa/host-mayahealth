import { View } from "react-native";
import { Field } from "./enrollment-primitives";
import type { VisitItem } from "@mayahealth/types/visit";

const labels = {
  name: "common:name",
  dosage: "common:strength",
  form: "common:form",
  dose: "common:dose",
  frequency: "common:frequency",
  duration: "common:duration",
  times: "common:dose_times",
  instructions: "common:instructions",
  startDate: "common:startDate",
  endDate: "common:endDate",
  quantity: "common:quantity",
  refillsRemaining: "common:refillsRemaining",
  refillDate: "common:refillDate",
  prescriber: "common:prescriber",
  pharmacy: "common:pharmacy",
  notes: "common:notes",
} as const;
const supplemental = [
  "times",
  "instructions",
  "startDate",
  "endDate",
  "refillsRemaining",
  "refillDate",
  "prescriber",
  "pharmacy",
  "notes",
] as const;
export function MedicineDetailsForm({
  value,
  onChange,
  supplementalOnly = false,
}: {
  value: Partial<VisitItem>;
  onChange: (value: Partial<VisitItem>) => void;
  supplementalOnly?: boolean;
}) {
  const fields = supplementalOnly
    ? supplemental
    : (Object.keys(labels) as (keyof typeof labels)[]);
  return (
    <View style={{ gap: 12 }}>
      {fields.map((key) => (
        <Field
          key={key}
          label={labels[key]}
          onLightSurface
          placeholder={
            key === "dose"
              ? "common:dose_hint"
              : key === "duration"
                ? "common:duration_hint"
                : key === "instructions"
                  ? "common:instructions_hint"
                  : key.endsWith("Date")
                    ? "YYYY-MM-DD"
                    : undefined
          }
          keyboardType={
            key === "quantity" || key === "refillsRemaining"
              ? "number-pad"
              : "default"
          }
          value={
            key === "times"
              ? (value.times ?? []).join(",")
              : key.endsWith("Date")
                ? String(value[key] ?? "").slice(0, 10)
                : String(value[key] ?? "")
          }
          onChangeText={(text) => {
            if (key === "quantity" || key === "refillsRemaining") {
              if (
                !/^\d*$/.test(text) ||
                (text && !Number.isSafeInteger(Number(text)))
              )
                return;
              onChange({ ...value, [key]: text ? Number(text) : undefined });
            } else
              onChange({
                ...value,
                [key]: key === "times" ? text.split(",") : text,
              });
          }}
        />
      ))}
    </View>
  );
}
