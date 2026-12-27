import { Href, Link } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type SettingsLinkProps = {
  title: string;
  description: string;
  href: Href;
};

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

export function SettingsLink({ title, description, href }: SettingsLinkProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <Link href={href} asChild>
      <Pressable accessibilityLabel={`${title} ${description}`} style={styles.link}>
        <View style={styles.content}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        <Text style={styles.arrow}>→</Text>
      </Pressable>
    </Link>
  );
}
