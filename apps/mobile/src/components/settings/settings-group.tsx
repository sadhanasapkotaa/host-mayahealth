import { Children, Fragment, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { LocalizedText as Text } from "@/components/localized-text";
import { colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";

export function SettingsGroup({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const rows = Children.toArray(children);
  return (
    <View style={styles.wrap}>
      {title ? (
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      ) : null}
      <View style={styles.card}>
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  title: {
    marginLeft: 6,
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: "hidden",
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginLeft: 66,
    marginRight: 14,
  },
});
