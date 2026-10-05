import { SafeAreaView } from "react-native-safe-area-context";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { LocalizedText as Text } from "@/components/localized-text";
import {
  Header,
  Notice,
  Screen,
  PrimaryButton,
} from "@/components/enrollment-primitives";
import { apiClient } from "@/lib/api-client";
type RecordData = {
  member: { fullName: string; mayaId: string };
  medications: { _id: string; name: string; dosage?: string; form?: string }[];
  purchases: {
    _id: string;
    totalAmount: number;
    items: { name: string; quantity?: number }[];
  }[];
};
export default function CustomerRecord() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const router = useRouter();
  const [data, setData] = useState<RecordData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    apiClient
      .request<RecordData>(`/health/members/${memberId}/visits`)
      .then(setData)
      .catch(() =>
        setError(
          "pharmacist-customer-record:could_not_load_customer_record_55e836",
        ),
      );
  }, [memberId]);
  return (
    <Screen fullBleed>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingVertical: 20,
            gap: 16,
          }}
        >
          <Header onBack={() => router.back()} />
          {error ? <Notice>{error}</Notice> : null}
          {data && (
            <View
              style={{
                backgroundColor: "white",
                padding: 20,
                gap: 16,
                borderRadius: 12,
              }}
            >
              <Text style={{ fontSize: 24 }}>{data.member.fullName}</Text>
              <Text>{data.member.mayaId}</Text>
              <Text style={{ fontSize: 20 }}>
                {"pharmacist-customer-record:recorded_medicines_6a27e0"}
              </Text>
              {data.medications.map((m) => (
                <Text key={m._id}>
                  {m.name} {m.dosage} {m.form}
                </Text>
              ))}
              <Text style={{ fontSize: 20 }}>
                {"pharmacist-customer-record:purchase_history_575453"}
              </Text>
              {data.purchases.map((p) => (
                <View key={p._id}>
                  <Text>NPR {p.totalAmount.toFixed(2)}</Text>
                  {p.items.map((i, n) => (
                    <Text key={n}>
                      {i.quantity == null
                        ? i.name
                        : uiMessage(
                            "pharmacist-customer-record:value_quantity_value_f5ecf0",
                            { v0: i.name, v1: i.quantity },
                          )}
                    </Text>
                  ))}
                </View>
              ))}
              <PrimaryButton
                label="pharmacist-customer-record:record_medicines_a6cd97"
                onPress={() =>
                  router.push({
                    pathname: "/(app)/purchase",
                    params: { memberId },
                  })
                }
              />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
