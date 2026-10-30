import { NavigationHeader } from "./navigation-header";
import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { useCallback, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Screen, textStyles, uiStyles } from "@mayahealth/theme/components";
import { MaxMobileContentWidth } from "@/constants/theme";
import { StatusBar } from "expo-status-bar";
import { useFocusEffect } from "expo-router";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from "@/components/localized-text";
export { Action } from "./ui";
export function PortalPage({
  title,
  children,
  actions,
  onBack,
  onRefresh,
  showTitle = true,
}: {
  title: string;
  showTitle?: boolean;
  children: ReactNode;
  actions?: ReactNode;
  onBack?: () => void;
  onRefresh?: () => Promise<unknown>;
}) {
  const tabBarHeight = useTabBarHeight();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return (
    <Screen fullBleed tone="light">
      {focused && <StatusBar style="dark" />}
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            alwaysBounceVertical={Boolean(onRefresh)}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => void refresh()}
                />
              ) : undefined
            }
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              portalStyles.content,
              { paddingBottom: tabBarHeight + 24 },
            ]}
          >
            {onBack ? (
              <>
                <NavigationHeader title={title} onBack={onBack} />
                {actions}
              </>
            ) : showTitle ? (
              <View style={portalStyles.row}>
                <Text
                  accessibilityRole="header"
                  style={[
                    portalStyles.title,
                    { flexGrow: 1, flexShrink: 1, flexBasis: 180 },
                  ]}
                >
                  {title}
                </Text>
                {actions}
              </View>
            ) : (
              actions
            )}
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}
export function Input({
  label,
  value,
  onChangeText,
  numeric = false,
  secure = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  numeric?: boolean;
  secure?: boolean;
  disabled?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={portalStyles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        editable={!disabled}
        value={value}
        onChangeText={onChangeText}
        style={portalStyles.input}
        keyboardType={numeric ? "decimal-pad" : "default"}
        secureTextEntry={secure}
        autoCapitalize="none"
      />
    </View>
  );
}
export const portalStyles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 20,
    width: "100%",
    maxWidth: MaxMobileContentWidth,
    alignSelf: "center",
  },
  title: textStyles.title,
  card: uiStyles.card,
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: textStyles.label,
  text: textStyles.body,
  muted: textStyles.supporting,
  input: uiStyles.input,
  button: uiStyles.button,
  buttonText: textStyles.button,
  error: { ...textStyles.body, ...uiStyles.error },
});
