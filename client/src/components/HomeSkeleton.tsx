import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { BinderCard } from "@/components/BinderCard";
import { CardColumns } from "@/components/CardColumns";
import { SkeletonBar } from "@/components/SkeletonBar";
import { Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

const EXPENSE_WIDTHS = [130, 90, 110];
const CATEGORY_ROWS = [0, 1, 2];

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    line: {
      minHeight: s(22),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: s(4),
    },
    header: {
      paddingBottom: s(8),
    },
    divider: {
      marginHorizontal: s(4),
      borderTopWidth: StyleSheet.hairlineWidth,
      borderStyle: "dotted",
      borderColor: colors.secondaryText,
    },
    list: {
      marginTop: s(8),
    },
    expense: {
      paddingVertical: s(7),
    },
    bars: {
      gap: s(8),
    },
  });
}

export function HomeSkeleton() {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <CardColumns
      left={
        <BinderCard title="Obligatoire" color={colors.mandatory}>
          <View style={[styles.line, styles.header]}>
            <SkeletonBar width={110} />
            <SkeletonBar width={70} />
          </View>
          <View style={styles.divider} />
          <View style={styles.list}>
            {EXPENSE_WIDTHS.map((width) => (
              <View key={width} style={[styles.line, styles.expense]}>
                <SkeletonBar width={width} />
                <SkeletonBar width={48} />
              </View>
            ))}
          </View>
        </BinderCard>
      }
      right={
        <BinderCard title="Catégories" color={colors.categories}>
          <View style={[styles.line, styles.header]}>
            <SkeletonBar width={90} />
            <SkeletonBar width={70} />
          </View>
          <View style={styles.bars}>
            {CATEGORY_ROWS.map((row) => (
              <SkeletonBar key={row} height={40} />
            ))}
          </View>
        </BinderCard>
      }
    />
  );
}
