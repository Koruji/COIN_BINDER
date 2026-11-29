import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CoinLoader } from "@/components/CoinLoader";
import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type LoadingPillProps = {
  text: string;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    anchor: {
      position: "absolute",
      left: 0,
      right: 0,
      alignItems: "center",
      pointerEvents: "none",
    },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: s(8),
      paddingVertical: s(6),
      paddingLeft: s(10),
      paddingRight: s(16),
      backgroundColor: colors.text,
      borderRadius: s(30),
    },
    text: {
      color: colors.background,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
  });
}

export function LoadingPill({ text }: LoadingPillProps) {
  const scale = useScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <View style={[styles.anchor, { top: insets.top + scaled(12, scale) }]}>
      <View style={styles.pill} accessibilityLiveRegion="polite">
        <CoinLoader />
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}
