import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";
import { blend } from "@/utils/color";
import {
  isLongEnough,
  PASSWORD_MIN_LENGTH,
  passwordLength,
  passwordStrength,
} from "@/utils/password";

type PasswordGaugeProps = {
  password: string;
};

const LEVELS = [1, 2, 3, 4];

function createStyles(scale: number, color: string, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    bars: {
      flexDirection: "row",
      gap: s(4),
      marginTop: s(8),
    },
    bar: {
      flex: 1,
      height: s(5),
      borderRadius: s(3),
      backgroundColor: blend(colors.border, colors.card, 0.45),
    },
    filled: {
      backgroundColor: color,
    },
    texts: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: s(8),
      paddingTop: s(5),
      paddingHorizontal: s(2),
    },
    label: {
      color,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    count: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
  });
}

function describeLength(password: string) {
  const length = passwordLength(password);

  if (length === 0) return `${PASSWORD_MIN_LENGTH} caractères minimum`;
  if (!isLongEnough(password)) return `${length} sur ${PASSWORD_MIN_LENGTH} caractères`;
  return `${length} caractères`;
}

export function PasswordGauge({ password }: PasswordGaugeProps) {
  const scale = useScale();
  const colors = useColors();
  const { level, label } = passwordStrength(password);
  const color = [colors.border, colors.danger, colors.coin, colors.income, colors.income][level];
  const styles = useMemo(() => createStyles(scale, color, colors), [scale, color, colors]);

  return (
    <View>
      <View style={styles.bars}>
        {LEVELS.map((bar) => (
          <View key={bar} style={[styles.bar, bar <= level && styles.filled]} />
        ))}
      </View>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.count}>{describeLength(password)}</Text>
      </View>
    </View>
  );
}
