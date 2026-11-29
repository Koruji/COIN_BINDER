import { Image } from "expo-image";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { icons } from "@/constants/icons";
import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type ErrorPillProps = {
  text: string;
  actionLabel: string;
  onAction: () => void;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    anchor: {
      position: "absolute",
      left: 0,
      right: 0,
      alignItems: "center",
      pointerEvents: "box-none",
    },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: s(8),
      minHeight: s(40),
      paddingHorizontal: s(14),
      backgroundColor: colors.danger,
      borderRadius: s(30),
    },
    icon: {
      width: s(16),
      height: s(16),
    },
    text: {
      color: colors.onColor,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    action: {
      fontFamily: fonts.monoBold,
      textDecorationLine: "underline",
    },
  });
}

export function ErrorPill({ text, actionLabel, onAction }: ErrorPillProps) {
  const scale = useScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <View style={[styles.anchor, { top: insets.top + scaled(12, scale) }]}>
      <Pressable accessibilityRole="button" onPress={onAction} style={styles.pill}>
        <Image source={icons.alert} tintColor={colors.onColor} style={styles.icon} />
        <Text style={styles.text} accessibilityLiveRegion="polite">
          {text}
        </Text>
        <Text style={[styles.text, styles.action]}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}
