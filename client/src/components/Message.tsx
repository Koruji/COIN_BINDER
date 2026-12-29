import { Image } from "expo-image";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { icons } from "@/constants/icons";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";
import { blend } from "@/utils/color";

type MessageProps = {
  text: string;
  variant?: "error" | "warning" | "success";
};

function createStyles(scale: number, color: string, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    container: {
      minHeight: s(38),
      flexDirection: "row",
      alignItems: "center",
      gap: s(10),
      paddingHorizontal: s(10),
      paddingVertical: s(8),
      backgroundColor: blend(colors.secondaryText, colors.card, 0.13),
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: color,
      borderRadius: s(radii.small),
    },
    icon: {
      width: s(18),
      height: s(18),
    },
    text: {
      flex: 1,
      color,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
  });
}

const variants = {
  error: { color: "danger", icon: icons.alert },
  warning: { color: "categories", icon: icons.alert },
  success: { color: "income", icon: icons.confirm },
} as const;

export function Message({ text, variant = "error" }: MessageProps) {
  const scale = useScale();
  const colors = useColors();
  const { icon, color: colorName } = variants[variant];
  const color = colors[colorName];
  const styles = useMemo(() => createStyles(scale, color, colors), [scale, color, colors]);

  return (
    <View style={styles.container}>
      <Image source={icon} tintColor={color} style={styles.icon} />
      <Text style={styles.text} accessibilityRole="alert">
        {text}
      </Text>
    </View>
  );
}
