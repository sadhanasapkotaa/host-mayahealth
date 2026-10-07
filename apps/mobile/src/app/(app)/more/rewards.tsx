import { Detail, SectionHeading, Status } from "@/components/ui";
import { View } from "react-native";
import { router } from "expo-router";
import { PortalPage, Action, portalStyles as s } from "@/components/portal";
import { LocalizedText as Text } from "@/components/localized-text";
import { getRewards } from "@/services/health.service";
import { useCustomerQuery } from "@/lib/customer-query";

const sectionLabels = {
  identity: "common:points_section_identity",
  dateOfBirth: "common:points_section_date_of_birth",
  address: "common:points_section_address",
  bloodGroup: "common:points_section_blood_group",
  allergies: "common:points_section_allergies",
};

export default function RewardsScreen() {
  const query = useCustomerQuery("rewards", getRewards);
  const rewards = query.data;
  return (
    <PortalPage
      title="common:maya_points"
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
      {query.isError && <Text style={s.error}>{"common:retry_error"}</Text>}
      {rewards ? (
        <>
          <View style={s.card}>
            <Text style={s.title}>{rewards.available}</Text>
            <Text style={s.label}>{"common:points_available"}</Text>
            <Text style={s.text}>{"common:points_conversion"}</Text>
            <Detail label="common:points_pending" value={rewards.pending} />
            <Detail label="common:points_redeemed" value={rewards.redeemed} />
            <Detail label="common:points_expired" value={rewards.expired} />
            <Text style={s.label}>{"common:points_next_expiry"}</Text>
            {rewards.nextExpiry ? (
              <Text style={s.text}>
                {rewards.nextExpiry.points} ·{" "}
                {new Date(rewards.nextExpiry.expiresAt).toLocaleDateString()}
              </Text>
            ) : (
              <Text style={s.text}>{"common:points_no_expiry"}</Text>
            )}
          </View>
          <View style={s.card}>
            <SectionHeading>{"common:points_earning_rules"}</SectionHeading>
            <Text style={s.text}>{"common:points_health_check_rule"}</Text>
            <Text style={s.text}>{"common:points_profile_rule"}</Text>
            <Text style={s.muted}>{"common:points_rules_conditions"}</Text>
            {rewards.profileSections.map((item) => (
              <Detail
                key={item.section}
                label={sectionLabels[item.section]}
                value={
                  item.rewarded
                    ? "common:points_section_rewarded"
                    : item.completed
                      ? "common:points_section_complete"
                      : "common:points_section_incomplete"
                }
              />
            ))}
          </View>
          <SectionHeading>{"common:points_history"}</SectionHeading>
          {rewards.activities.length === 0 && <Status label="common:empty" />}
          {rewards.activities.map((activity) => (
            <View key={activity._id} style={s.card}>
              <Text style={s.label}>{activity.title}</Text>
              {activity.profileSection && (
                <Text style={s.text}>
                  {sectionLabels[activity.profileSection]}
                </Text>
              )}
              <Text style={s.text}>
                {activity.points > 0 ? "+" : ""}
                {activity.points}
              </Text>
              <Text style={s.text}>{activity.description}</Text>
              <Text style={s.muted}>
                {new Date(activity.createdAt).toLocaleDateString()}
              </Text>
              {activity.pharmacyId && (
                <Text style={s.muted}>{activity.pharmacyId}</Text>
              )}
              <Text style={s.muted}>{`common:points_${activity.state}`}</Text>
              {activity.expiresAt && (
                <Detail
                  label="common:points_expiry_date"
                  value={new Date(activity.expiresAt).toLocaleDateString()}
                />
              )}
            </View>
          ))}
        </>
      ) : query.isError ? null : (
        <Status label="common:loading" loading />
      )}
    </PortalPage>
  );
}
