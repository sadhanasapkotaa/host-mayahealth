import { NavigationHeader } from "./navigation-header";
import { useTabBarHeight } from "@/hooks/use-tab-bar-height";
import { useCallback, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Screen, textStyles, uiStyles } from "@mayahealth/theme/components";
import { MaxMobileContentWidth, colors } from "@/constants/theme";
import { StatusBar } from "expo-status-bar";
import { useFocusEffect } from "expo-router";
import {
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable,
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
export function Select({
  label,
  value,
  options,
  onChange,
  placeholder = "",
  disabled = false,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          portalStyles.input,
          portalStyles.selectField,
          disabled && { opacity: 0.6 },
        ]}
      >
        <Text style={value ? portalStyles.text : portalStyles.muted}>
          {value || placeholder}
        </Text>
        <Text style={portalStyles.muted}>{"▾"}</Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="common:cancel"
          style={portalStyles.selectBackdrop}
          onPress={() => setOpen(false)}
        >
          <View style={portalStyles.selectSheet}>
            <Text style={portalStyles.label}>{label}</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {options.map((option) => {
                const selected = option === value;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onChange(option);
                      setOpen(false);
                    }}
                    style={[
                      portalStyles.selectOption,
                      selected && { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <Text style={portalStyles.text}>{option}</Text>
                    {selected && <Text style={portalStyles.text}>{"✓"}</Text>}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
export const portalStyles = StyleSheet.create({
  selectField: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    padding: 24,
  },
  selectSheet: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    width: "100%",
    maxWidth: MaxMobileContentWidth,
    alignSelf: "center",
  },
  selectOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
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
