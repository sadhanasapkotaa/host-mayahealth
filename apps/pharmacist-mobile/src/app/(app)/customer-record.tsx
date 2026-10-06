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
import {
  Card,
  Detail,
  SectionHeading,
  Status,
  textStyles,
  uiStyles,
} from "@/components/ui";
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
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingVertical: 20,
            gap: 16,
          }}
        >
          <Header onBack={() => router.back()} />
          {error ? <Notice>{error}</Notice> : null}
          {!data && !error ? <Status label="common:loading" loading /> : null}
          {data && (
            <>
              <Card>
                <Text accessibilityRole="header" style={textStyles.title}>
                  {data.member.fullName}
                </Text>
                <Detail label="common:maya_card" value={data.member.mayaId} />
              </Card>
              <Card>
                <SectionHeading>
                  {"pharmacist-customer-record:recorded_medicines_6a27e0"}
                </SectionHeading>
                {data.medications.length === 0 ? (
                  <Status label="common:empty" />
                ) : null}
                {data.medications.map((medicine) => (
                  <View key={medicine._id} style={uiStyles.detail}>
                    <Text style={textStyles.label}>{medicine.name}</Text>
                    <Text style={textStyles.supporting}>
                      {[medicine.dosage, medicine.form]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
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
              </Card>
              <Card>
                <SectionHeading>
                  {"pharmacist-customer-record:purchase_history_575453"}
                </SectionHeading>
                {data.purchases.length === 0 ? (
                  <Status label="common:empty" />
                ) : null}
                {data.purchases.map((purchase) => (
                  <View key={purchase._id} style={uiStyles.detail}>
                    <Detail
                      label="common:amount"
                      value={`NPR ${purchase.totalAmount.toFixed(2)}`}
                    />
                    {purchase.items.map((item, index) => (
                      <Text key={index} style={textStyles.supporting}>
                        {item.quantity == null
                          ? item.name
                          : uiMessage(
                              "pharmacist-customer-record:value_quantity_value_f5ecf0",
                              { v0: item.name, v1: item.quantity },
                            )}
                      </Text>
                    ))}
                  </View>
                ))}
              </Card>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
