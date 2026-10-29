import type { ComponentProps, ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import {
  Button,
  Card,
  textStyles,
  uiStyles,
} from "@mayahealth/theme/components";
import { Colors } from "@mayahealth/theme";
import { LocalizedText as Text } from "./localized-text";
import { useLanguage } from "@/lib/language-context";
export { Card, textStyles, uiStyles };

export function Action({
  label,
  variant = "primary",
  ...props
}: Omit<ComponentProps<typeof Button>, "children"> & { label: string }) {
  const { t } = useLanguage();
  return (
    <Button
      {...props}
      variant={variant}
      accessibilityLabel={t(props.accessibilityLabel ?? label)}
    >
      <Text
        style={[
          textStyles.button,
          variant === "destructive" && textStyles.destructiveButton,
        ]}
      >
        {label}
      </Text>
    </Button>
  );
}
export function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={textStyles.heading}>
      {children}
    </Text>
  );
}
export function Detail({ label, value }: { label: string; value?: ReactNode }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <View style={uiStyles.detail}>
      <Text style={textStyles.supporting}>{label}</Text>
      <Text style={textStyles.label}>{value}</Text>
    </View>
  );
}
export function Status({
  label,
  error = false,
  loading = false,
}: {
  label: string;
  error?: boolean;
  loading?: boolean;
}) {
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole={error ? "alert" : undefined}
      style={[
        uiStyles.notice,
        error && { backgroundColor: Colors.light.errorSoft },
      ]}
    >
      {loading && <ActivityIndicator color={Colors.light.primary} />}
      <Text
        style={[textStyles.supporting, error && { color: Colors.light.error }]}
      >
        {label}
      </Text>
    </View>
  );
}
