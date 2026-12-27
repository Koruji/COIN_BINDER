import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type InfoRowProps = {
  label: string;
  value: string;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: s(12),
    },
    label: {
      flex: 2,
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
      lineHeight: s(18),
    },
    value: {
      flex: 3,
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
      lineHeight: s(18),
    },
  });
}

export function InfoRow({ label, value }: InfoRowProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}
