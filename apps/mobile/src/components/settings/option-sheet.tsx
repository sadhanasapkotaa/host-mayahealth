import { Modal, Pressable as RNPressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "@/components/localized-text";
import { colors } from "@/constants/theme";
import { fontFamilies } from "@mayahealth/theme";

export type SheetOption<T extends string> = { value: T; label: string };

export function OptionSheet<T extends string>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: SheetOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <RNPressable
        accessibilityLabel="common:cancel"
        accessibilityRole="button"
        style={styles.backdrop}
        onPress={onClose}
      />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {options.map((option) => {
          const active = option.value === selected;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => {
                onSelect(option.value);
                onClose();
              }}
              style={({ pressed }) => [
                styles.option,
                active && styles.optionActive,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.optionLabel}>{option.label}</Text>
              {active ? (
                <Ionicons
                  name="checkmark-circle"
                  size={24}
                  accessible={false}
                  color={colors.teal}
                />
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 8,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: 8,
  },
  title: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 20,
    lineHeight: 28,
    color: colors.text,
    marginBottom: 4,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  optionActive: {
    backgroundColor: colors.successSoft,
    borderColor: colors.teal,
  },
  optionLabel: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 17,
    lineHeight: 24,
    color: colors.text,
  },
  pressed: { opacity: 0.76 },
});
