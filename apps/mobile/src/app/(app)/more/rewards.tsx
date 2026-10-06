import { Detail, SectionHeading, Status, textStyles } from "@/components/ui";
import { colors } from "@/constants/theme";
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
    <PortalPage
      title="common:rewards"
      onBack={() => router.back()}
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
      {query.isError ? (
        <Text style={s.error}>{"common:retry_error"}</Text>
      ) : null}
      {rewards ? (
        <>
          <View style={s.card}>
            <Text style={s.title}>{rewards.points}</Text>
            <Text style={s.muted}>{"common:points"}</Text>
            <Text style={s.label}>{rewards.tier}</Text>
            <Detail label="common:next_tier" value={rewards.nextTier} />
            <Text style={textStyles.label}>{"common:rewards_progress"}</Text>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(progress),
              }}
              style={{
                height: 8,
                borderRadius: 4,
                backgroundColor: colors.backgroundElement,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${progress}%`,
                  height: "100%",
                  backgroundColor: colors.teal,
                }}
              />
            </View>
            <Text style={s.muted}>
              {rewards.points}/{rewards.nextTierAt} · {Math.round(progress)}%
            </Text>
          </View>
          <Status label="common:earning" />
          <SectionHeading>
            {"pharmacist-activity:activity_details_f55267"}
          </SectionHeading>
          {rewards.activities.length === 0 ? (
            <Status label="common:empty" />
          ) : null}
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
      ) : query.isError ? null : (
        <Status label="common:loading" loading />
      )}
    </PortalPage>
  );
}
