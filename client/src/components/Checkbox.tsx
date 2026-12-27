import { Image } from "expo-image";
import { useMemo } from "react";
import { KeyDownEvent, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { icons } from "@/constants/icons";
import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type CheckboxProps = {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: s(10),
      padding: s(2),
    },
    box: {
      width: s(20),
      height: s(20),
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.text,
      borderRadius: s(5),
    },
    checked: {
      backgroundColor: colors.text,
    },
    icon: {
      width: s(14),
      height: s(14),
    },
    texts: {
      flex: 1,
      gap: s(2),
    },
    label: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
      lineHeight: s(18),
    },
    description: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
      lineHeight: s(17),
    },
  });
}

export function Checkbox({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: CheckboxProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  function toggleWithSpace(event: KeyDownEvent) {
    if (event.nativeEvent.key !== " ") return;
    event.preventDefault();
    if (!disabled) onChange(!checked);
  }

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityHint={description}
      aria-checked={checked}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      onKeyDown={Platform.OS === "web" ? toggleWithSpace : undefined}
      style={styles.row}
    >
      <View style={[styles.box, checked && styles.checked]}>
        {checked ? (
          <Image source={icons.confirm} tintColor={colors.onColor} style={styles.icon} />
        ) : null}
      </View>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
    </Pressable>
  );
}
