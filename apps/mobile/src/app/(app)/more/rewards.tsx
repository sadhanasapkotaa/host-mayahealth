import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Status } from "@/components/ui";
import { PortalPage, portalStyles as s } from "@/components/portal";
import { LocalizedText as Text } from "@/components/localized-text";
import { message as uiMessage } from "@mayahealth/i18n/core";
import { SettingsGroup } from "@/components/settings/settings-group";
import { getCampaignOffers, getRewards } from "@/services/health.service";
import { useLanguage } from "@/lib/language-context";
import { useCustomerQuery } from "@/lib/customer-query";
import { colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";

const sectionLabels = {
  identity: "common:points_section_identity",
  dateOfBirth: "common:points_section_date_of_birth",
  address: "common:points_section_address",
  bloodGroup: "common:points_section_blood_group",
  allergies: "common:points_section_allergies",
};

function Stat({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: number;
}) {
  return (
    <View style={styles.stat}>
      <View style={styles.statIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <Text style={styles.statValue}>{String(value)}</Text>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

function Row({
  icon,
  tone = "neutral",
  title,
  subtitle,
  trailing,
  trailingTone = "neutral",
}: {
  icon: keyof typeof Ionicons.glyphMap;
  tone?: "neutral" | "positive" | "negative" | "gold";
  title: string;
  subtitle?: string;
  trailing?: string;
  trailingTone?: "neutral" | "positive" | "negative";
}) {
  const tile = {
    neutral: colors.successSoft,
    positive: colors.successSoft,
    negative: colors.errorSoft,
    gold: colors.secondary,
  }[tone];
  const iconColor = {
    neutral: colors.primary,
    positive: colors.teal,
    negative: colors.destructive,
    gold: colors.primary,
  }[tone];
  return (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: tile }]}>
        <Ionicons name={icon} size={22} color={iconColor} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {trailing ? (
        <Text
          style={[
            styles.rowTrailing,
            trailingTone === "positive" && { color: colors.teal },
            trailingTone === "negative" && { color: colors.destructive },
          ]}
        >
          {trailing}
        </Text>
      ) : null}
    </View>
  );
}

export default function RewardsScreen() {
  const query = useCustomerQuery("rewards", getRewards);
  const rewards = query.data;
  const offers = useCustomerQuery("offers", getCampaignOffers);
  const { language } = useLanguage();
  const number = new Intl.NumberFormat(language);
  const money = new Intl.NumberFormat(language, { style: "currency", currency: "NPR" });
  return (
    <PortalPage
      title="common:maya_points"
      onBack={() => router.back()}
      onRefresh={() => Promise.all([query.refetch(), offers.refetch()])}
    >
      {(query.isError || offers.isError) && (
        <Text style={s.error}>{"common:retry_error"}</Text>
      )}
      {!offers.isError && !!offers.data?.length && (
        <Text accessibilityRole="header" style={s.label}>{"common:campaign_offers"}</Text>
      )}
      {!offers.isError &&
        offers.data?.map((offer) => (
          <View key={offer.id} style={s.card}>
            <Text style={s.label}>{offer.title[language]}</Text>
            <Text>{offer.terms[language]}</Text>
            {offer.voucherOffer && <Text>{"common:voucher_offer"}</Text>}
            {offer.rule?.kind === "multiplier" && (
              <Text>{uiMessage("common:campaign_multiplier_value", { factor: number.format(offer.rule.factor) })}</Text>
            )}
            {offer.rule?.kind === "grant" && (
              <Text>{uiMessage("common:campaign_points_value", { points: number.format(offer.rule.points) })}</Text>
            )}
            {(offer.rule?.kind === "bands" || offer.rule?.kind === "band") &&
              (offer.rule.kind === "bands" ? offer.rule.bands : [offer.rule]).map((band) => (
                <Text key={band.minPaisa}>{uiMessage("common:campaign_spend_band_value", {
                  min: money.format(band.minPaisa / 100), max: money.format(band.maxPaisa / 100),
                  points: number.format(band.points),
                })}</Text>
              ))}
            <Text>{offer.voucherOffer ? "common:campaign_use_voucher" :
              offer.rule?.kind === "grant" ? "common:campaign_use_grant" : "common:campaign_use_purchase"}</Text>
            {offer.voucherRestrictions?.map((scope, index) => (
              <View key={index}>
                {scope.requiresMembership && (
                  <Text>
                    {scope.organizationGroups
                      .map((group) => group.join(" / "))
                      .join(" + ") || "common:voucher_membership"}
                  </Text>
                )}
                {scope.pharmacyIds.length > 0 && (
                  <>
                    <Text>{"common:voucher_pharmacies"}</Text>
                    <Text>{scope.pharmacyIds.join(", ")}</Text>
                  </>
                )}
                <Text>{"common:voucher_uses"}</Text>
                <Text>
                  {scope.maxUsesPerMember ?? "common:voucher_unlimited"}
                </Text>
              </View>
            ))}
            <Text>
              {offer.earning.from}{offer.earning.fromTime && ` · ${offer.earning.fromTime}`}
              {" – "}
              {offer.earning.through}{offer.earning.throughTime && ` · ${offer.earning.throughTime}`}
            </Text>
            {offer.pharmacyIds.length > 0 && (
              <Text>{offer.pharmacyIds.join(", ")}</Text>
            )}
          </View>
        ))}
      {rewards ? (
        <>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroCopy}>
                <Text style={styles.heroEyebrow}>
                  {"common:points_available"}
                </Text>
                <Text style={styles.heroValue}>
                  {String(rewards.available)}
                </Text>
              </View>
              <View style={styles.heroMark}>
                <Ionicons name="sparkles" size={28} color={colors.accent} />
              </View>
            </View>
            <Text style={styles.heroNote}>{"common:points_conversion"}</Text>
            <View style={styles.heroExpiry}>
              <Ionicons
                name="time-outline"
                size={18}
                color={colors.accent}
                accessible={false}
              />
              <Text style={styles.heroExpiryText}>
                {rewards.nextExpiry
                  ? `${rewards.nextExpiry.points} · ${new Date(rewards.nextExpiry.expiresAt).toLocaleDateString()}`
                  : "common:points_no_expiry"}
              </Text>
            </View>
          </View>

          <View style={styles.stats}>
            {rewards.held !== undefined && (
              <Stat
                icon="hourglass-outline"
                label="common:wallet_hold"
                value={rewards.held}
              />
            )}
            {rewards.outstandingRecovery !== undefined && (
              <Stat
                icon="alert-circle-outline"
                label="common:wallet_recovery"
                value={rewards.outstandingRecovery}
              />
            )}

            <Stat
              icon="hourglass-outline"
              label="common:points_pending"
              value={rewards.pending}
            />
            <Stat
              icon="gift-outline"
              label="common:points_redeemed"
              value={rewards.redeemed}
            />
            <Stat
              icon="alarm-outline"
              label="common:points_expired"
              value={rewards.expired}
            />
          </View>

          <SettingsGroup title="common:points_earning_rules">
            <Row
              icon="heart-outline"
              tone="gold"
              title="common:points_health_check_rule"
            />
            <Row
              icon="person-outline"
              tone="gold"
              title="common:points_profile_rule"
            />
            {rewards.profileSections.map((item) => (
              <Row
                key={item.section}
                icon={
                  item.rewarded || item.completed
                    ? "checkmark-circle"
                    : "ellipse-outline"
                }
                tone={item.rewarded || item.completed ? "positive" : "neutral"}
                title={sectionLabels[item.section]}
                trailing={
                  item.rewarded
                    ? "common:points_section_rewarded"
                    : item.completed
                      ? "common:points_section_complete"
                      : "common:points_section_incomplete"
                }
                trailingTone={
                  item.rewarded || item.completed ? "positive" : "neutral"
                }
              />
            ))}
          </SettingsGroup>
          <Text style={styles.conditions}>
            {"common:points_rules_conditions"}
          </Text>

          {rewards.activities.length === 0 ? (
            <Status label="common:empty" />
          ) : (
            <SettingsGroup title="common:points_history">
              {rewards.activities.map((activity) => {
                const gained = activity.points > 0;
                const details = [
                  activity.description,
                  new Date(activity.createdAt).toLocaleDateString(),
                  activity.pharmacyId,
                  activity.expiresAt
                    ? new Date(activity.expiresAt).toLocaleDateString()
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <Row
                    key={activity._id}
                    icon={
                      gained ? "add-circle-outline" : "remove-circle-outline"
                    }
                    tone={gained ? "positive" : "negative"}
                    title={activity.title}
                    subtitle={details}
                    trailing={`${gained ? "+" : ""}${activity.points}`}
                    trailingTone={gained ? "positive" : "negative"}
                  />
                );
              })}
            </SettingsGroup>
          )}
        </>
      ) : query.isError ? null : (
        <Status label="common:loading" loading />
      )}
    </PortalPage>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 22,
    padding: 20,
    gap: 14,
  },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  heroCopy: { flex: 1, minWidth: 0, gap: 2 },
  heroEyebrow: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.accent,
  },
  heroValue: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 52,
    lineHeight: 60,
    color: colors.textOnNavy,
  },
  heroMark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.tabBarInactive,
  },
  heroNote: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textOnNavy,
  },
  heroExpiry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.tabBarInactive,
  },
  heroExpiryText: {
    flex: 1,
    fontFamily: fontFamilies.latin.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textOnNavy,
  },
  stats: { flexDirection: "row", gap: 10 },
  stat: {
    flex: 1,
    gap: 6,
    padding: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.text,
  },
  statLabel: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    minHeight: 64,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  rowSubtitle: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  rowTrailing: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  conditions: {
    marginTop: -8,
    marginHorizontal: 6,
    fontFamily: fontFamilies.latin.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,
  },
});
