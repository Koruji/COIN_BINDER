import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type SettingsRowProps = {
  label: string;
  value: string;
  valueLabel?: string;
  note?: string;
  actionLabel?: string;
  onAction?: () => void;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: s(12),
      paddingHorizontal: s(4),
      paddingVertical: s(8),
    },
    content: {
      flex: 1,
      minWidth: 0,
      gap: s(2),
    },
    label: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
      textTransform: "uppercase",
    },
    value: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(13),
    },
    note: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
    },
    action: {
      color: colors.categories,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
  });
}

export function SettingsRow({
  label,
  value,
  valueLabel,
  note,
  actionLabel,
  onAction,
}: SettingsRowProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <View style={styles.row}>
      <View style={styles.content}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value} accessibilityLabel={valueLabel}>
          {value}
        </Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
      {actionLabel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          hitSlop={12}
        >
          <Text style={styles.action}>Modifier</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
