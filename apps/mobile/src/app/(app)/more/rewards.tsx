import { View } from "react-native";
import { router } from "expo-router";
import { PortalPage, Action, portalStyles as s } from "@/components/portal";
import { LocalizedText as Text } from "@/components/localized-text";
import { getRewards } from "@/services/health.service";
import { useCustomerQuery } from "@/lib/customer-query";
export default function RewardsScreen() {
  const query = useCustomerQuery("rewards", getRewards);
  const rewards = query.data;
  const progress = rewards
    ? Math.min(100, (rewards.points / Math.max(1, rewards.nextTierAt)) * 100)
    : 0;
  return (
    <PortalPage title="common:rewards">
      <Action label="common:back" onPress={() => router.back()} />
      {query.isError ? (
        <Text style={s.error}>{"common:retry_error"}</Text>
      ) : null}
      <Action
        label="common:refresh"
        onPress={() => {
          void query.refetch();
        }}
      />
      {rewards ? (
        <>
          <View style={s.card}>
            <Text style={s.title}>{rewards.points}</Text>
            <Text>{"common:points"}</Text>
            <Text style={s.label}>{rewards.tier}</Text>
            <Text>{"common:next_tier"}</Text>
            <Text>
              {rewards.nextTier} · {rewards.points}/{rewards.nextTierAt}
            </Text>
            <Text>{Math.round(progress)}%</Text>
          </View>
          <Text style={s.text}>{"common:earning"}</Text>
          {rewards.activities.map((activity, index) => (
            <View key={index} style={s.card}>
              <Text style={s.label}>
                {activity.title} · +{activity.points}
              </Text>
              <Text style={s.text}>{activity.description}</Text>
              <Text style={s.muted}>
                {activity.createdAt
                  ? new Date(activity.createdAt).toLocaleDateString()
                  : ""}
              </Text>
            </View>
          ))}
        </>
      ) : (
        <Text>{"common:loading"}</Text>
      )}
    </PortalPage>
  );
}
