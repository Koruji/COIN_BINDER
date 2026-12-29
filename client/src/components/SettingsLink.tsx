import { Href, Link } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type SettingsLinkProps = {
  title: string;
  description: string;
  danger?: boolean;
  arrow?: "→" | "↓";
} & ({ href: Href } | { onPress: () => void; disabled?: boolean });

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    link: {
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
    title: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    danger: {
      color: colors.danger,
    },
    description: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
    },
    arrow: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(14),
    },
  });
}

export function SettingsLink({
  title,
  description,
  danger = false,
  arrow = "→",
  ...target
}: SettingsLinkProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const label = `${title} ${description}`;

  const content = (
    <>
      <View style={styles.content}>
        <Text style={[styles.title, danger && styles.danger]}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
      <Text style={styles.arrow}>{arrow}</Text>
    </>
  );

  if ("href" in target) {
    return (
      <Link href={target.href} asChild>
        <Pressable accessibilityLabel={label} style={styles.link}>
          {content}
        </Pressable>
      </Link>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={target.onPress}
      disabled={target.disabled}
      style={styles.link}
    >
      {content}
    </Pressable>
  );
}
