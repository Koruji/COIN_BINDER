import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type AuthSwitchProps = {
  question: string;
  actionLabel: string;
  onAction: () => void;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    row: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      gap: s(10),
      marginTop: s(4),
    },
    text: {
      color: colors.muted,
      fontFamily: fonts.titleRegular,
      fontSize: s(13),
    },
    action: {
      fontFamily: fonts.title,
      textDecorationLine: "underline",
    },
  });
}

export function AuthSwitch({ question, actionLabel, onAction }: AuthSwitchProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <View style={styles.row}>
      <Text style={styles.text}>{question}</Text>
      <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
        <Text style={[styles.text, styles.action]}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}
