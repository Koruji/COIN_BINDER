import { ReactNode, useMemo } from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";

import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type BinderCardProps = {
  title: string;
  color?: string;
  header?: ReactNode;
  children?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
};

function createStyles(scale: number, color: string, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    wrapper: {
      width: "100%",
      maxWidth: 560,
    },
    tab: {
      alignSelf: "flex-start",
      minWidth: "28%",
      height: s(26),
      paddingHorizontal: s(16),
      justifyContent: "center",
      backgroundColor: color,
      borderTopLeftRadius: s(radii.large),
      borderTopRightRadius: s(radii.large),
    },
    headerTab: {
      height: s(38),
      alignItems: "center",
    },
    tabLabel: {
      color: colors.onColor,
      fontFamily: fonts.title,
      fontSize: s(14),
    },
    card: {
      backgroundColor: colors.card,
      borderTopRightRadius: s(radii.large),
      borderBottomLeftRadius: s(radii.large),
      borderBottomRightRadius: s(radii.large),
      paddingTop: s(14),
      paddingBottom: s(9),
      paddingHorizontal: s(10),
    },
    footer: {
      alignSelf: "flex-start",
      paddingHorizontal: s(4),
      paddingTop: s(14),
    },
    actionLabel: {
      color: color,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    joint: {
      position: "absolute",
      top: -1,
      left: 0,
      right: 0,
      height: s(5),
      backgroundColor: color,
      borderTopRightRadius: s(radii.large),
    },
  });
}

export function BinderCard({
  title,
  color,
  header,
  children,
  actionLabel,
  onAction,
  style,
}: BinderCardProps) {
  const scale = useScale();
  const colors = useColors();
  const tabColor = color ?? colors.categories;
  const styles = useMemo(
    () => createStyles(scale, tabColor, colors),
    [scale, tabColor, colors],
  );

  return (
    <View style={[styles.wrapper, style]}>
      <View style={[styles.tab, header ? styles.headerTab : null]}>
        {header ?? <Text style={styles.tabLabel}>{title}</Text>}
      </View>
      <View style={styles.card}>
        <View style={styles.joint} />
        {children}
        {actionLabel ? (
          <Pressable accessibilityRole="button" onPress={onAction} style={styles.footer}>
            <Text style={styles.actionLabel}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
