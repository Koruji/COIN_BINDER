import { Image, ImageSource } from "expo-image";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { MonthSwitcher } from "@/components/MonthSwitcher";
import { BinderCard } from "@/components/BinderCard";
import { SkeletonBar } from "@/components/SkeletonBar";
import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";
import { useWideScreen, WIDE_CONTENT_WIDTH } from "@/hooks/useWideScreen";

type HeaderProps = {
  userName: string;
  avatar?: ImageSource;
  month: number;
  year: number;
  expenses: string | null;
  onPreviousMonth?: () => void;
  onNextMonth?: () => void;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    wrapper: {
      width: "100%",
      maxWidth: 560,
      gap: s(24),
    },
    wide: {
      maxWidth: WIDE_CONTENT_WIDTH,
    },
    top: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 1,
      flexDirection: "row",
      justifyContent: "space-between",
    },
    greeting: {
      flexShrink: 1,
      marginRight: s(12),
      marginTop: s(8),
      color: colors.text,
      fontFamily: fonts.titleRegular,
      fontSize: s(17),
      lineHeight: s(24),
    },
    name: {
      fontFamily: fonts.title,
    },
    avatar: {
      marginTop: s(10),
      width: s(52),
      height: s(52),
      borderRadius: s(9),
      backgroundColor: colors.categories,
    },
    card: {
      marginTop: s(40),
    },
    summary: {
      paddingHorizontal: s(4),
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: s(6),
    },
    detail: {
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
  });
}

export function Header({
  userName,
  avatar,
  month,
  year,
  expenses,
  onPreviousMonth,
  onNextMonth,
}: HeaderProps) {
  const scale = useScale();
  const colors = useColors();
  const wide = useWideScreen();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <View style={[styles.wrapper, wide && styles.wide]}>
      <View>
        <View style={styles.top} pointerEvents="none">
          <Text style={styles.greeting} numberOfLines={1}>
            Bonjour, <Text style={styles.name}>{userName} !</Text>
          </Text>
          <Image
            source={avatar}
            style={styles.avatar}
            contentFit="cover"
            accessibilityLabel={`Avatar de ${userName}`}
          />
        </View>
        <BinderCard title="Résumé du mois" color={colors.text} style={[styles.card, wide && styles.wide]}>
          <View style={styles.summary}>
            <View style={styles.detailRow}>
              <Text style={[styles.detail, { color: colors.mandatory }]}>
                Dépenses
              </Text>
              {expenses === null ? (
                <SkeletonBar width={60} />
              ) : (
                <Text style={[styles.detail, { color: colors.mandatory }]}>
                  {expenses}
                </Text>
              )}
            </View>
          </View>
        </BinderCard>
      </View>
      <MonthSwitcher
        month={month}
        year={year}
        onPrevious={onPreviousMonth}
        onNext={onNextMonth}
      />
    </View>
  );
}
