import { Link } from "expo-router";
import { useMemo } from "react";
import { StyleSheet } from "react-native";

import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    link: {
      alignSelf: "center",
      paddingVertical: s(6),
      color: colors.secondaryText,
      fontFamily: fonts.titleRegular,
      fontSize: s(13),
      textAlign: "center",
      textDecorationLine: "underline",
    },
  });
}

export function PrivacyLink() {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <Link href="/privacy" style={styles.link}>
      Confidentialité et mentions légales
    </Link>
  );
}
