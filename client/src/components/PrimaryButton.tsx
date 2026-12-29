import { useMemo } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    button: {
      height: s(40),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.text,
      borderRadius: s(radii.small),
    },
    danger: {
      backgroundColor: colors.danger,
    },
    disabled: {
      opacity: 0.5,
    },
    label: {
      color: colors.onColor,
      fontFamily: fonts.title,
      fontSize: s(14),
    },
  });
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  danger = false,
}: PrimaryButtonProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, danger && styles.danger, disabled && styles.disabled]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}
