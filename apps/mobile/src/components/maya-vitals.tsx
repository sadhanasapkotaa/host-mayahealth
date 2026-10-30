import { useCallback, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { fontFamilies } from "@mayahealth/theme";
import { colors } from "@/constants/theme";
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from "@/components/localized-text";
import { api } from "@/lib/api/client";
import { useCustomerQuery } from "@/lib/customer-query";
import type { CurrentVitals } from "@mayahealth/types/customer";
const getVitals = () =>
  api.get<CurrentVitals>("/health/vitals").then((response) => response.data);
export function MayaVitals({ onAdd }: { onAdd: () => void }) {
  const [focused, setFocused] = useState(false);
  const query = useCustomerQuery("vitals", getVitals);
  const refetch = query.refetch;
  useFocusEffect(
    useCallback(() => {
      const refresh = () => {
        if (AppState.currentState === "active") void refetch();
      };
      const timer = setInterval(refresh, 15000);
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => {
        clearInterval(timer);
        listener.remove();
      };
    }, [refetch]),
  );
  const vitals = query.data ?? {};
  const readings = [
    {
      label: "common:blood_pressure",
      value:
        vitals.systolic !== undefined && vitals.diastolic !== undefined
          ? `${vitals.systolic}/${vitals.diastolic} mmHg`
          : null,
      date: vitals.metadata?.systolic?.updatedAt,
    },
    {
      label: "common:pulse",
      value: vitals.pulse !== undefined ? `${vitals.pulse} bpm` : null,
      date: vitals.metadata?.pulse?.updatedAt,
    },
    {
      label: "common:randomBloodSugar",
      value:
        vitals.randomBloodSugar !== undefined
          ? `${vitals.randomBloodSugar} mg/dL`
          : null,
      date: vitals.metadata?.randomBloodSugar?.updatedAt,
    },
    {
      label: "common:spo2",
      value: vitals.spo2 !== undefined ? `${vitals.spo2}%` : null,
      date: vitals.metadata?.spo2?.updatedAt,
    },
    {
      label: "common:weight",
      value: vitals.weight !== undefined ? `${vitals.weight} kg` : null,
      date: vitals.metadata?.weight?.updatedAt,
    },
  ];
  return (
    <View style={styles.summary}>
      <Text style={styles.title}>{"common:vitals"}</Text>
      {query.isLoading ? (
        <Text style={styles.label}>{"common:loading"}</Text>
      ) : null}
      <View style={styles.grid}>
        {readings
          .filter((reading) => reading.value !== null)
          .map((reading) => (
            <View key={reading.label} style={styles.measurement}>
              <Text style={styles.label}>{reading.label}</Text>
              <View style={styles.reading}>
                <Text style={styles.value}>{reading.value}</Text>
                {reading.date ? (
                  <Text style={styles.date}>
                    {new Date(reading.date).toLocaleDateString()}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
      </View>
      {!query.isLoading &&
        !query.isError &&
        readings.some((reading) => reading.value === null) && (
          <Pressable
            accessibilityRole="button"
            onPress={onAdd}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[
              styles.addLink,
              focused && { outlineWidth: 2, outlineColor: colors.teal },
            ]}
          >
            <Text style={styles.addText}>{"common:add_readings"}</Text>
          </Pressable>
        )}
      {query.isError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {"common:retry_error"}
        </Text>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  addLink: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.successSoft,
  },
  addText: {
    fontFamily: fontFamilies.latin.semiBold,
    color: colors.teal,
    fontSize: 14,
  },
  summary: { gap: 6 },
  title: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 14,
    color: colors.text,
  },
  grid: { gap: 0 },
  measurement: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  reading: { flexShrink: 1, alignItems: "flex-end" },
  label: {
    flex: 1,
    fontFamily: fontFamilies.latin.regular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textSecondary,
  },
  value: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "right",
    color: colors.text,
  },
  date: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 11,
    lineHeight: 14,
    color: colors.textSecondary,
  },
  error: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 12,
    color: colors.error,
  },
});
