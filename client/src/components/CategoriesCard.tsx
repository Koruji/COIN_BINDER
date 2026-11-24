import { Image } from "expo-image";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { CategoryBar } from "@/components/CategoryBar";
import { BinderCard } from "@/components/BinderCard";
import { DEFAULT_SCHEME, fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";
import { CategoryRow } from "@/types/categories";
import { categoryAmount, formatAmount, totalAmount, categoryRatio } from "@/utils/amount";

type CategoriesCardProps = {
  categories: CategoryRow[];
  color?: string;
  onManageExpenses?: (category: { id: number; name: string }) => void;
  onAddCategory?: () => void;
};

const noElement =
  DEFAULT_SCHEME === "dark"
    ? require("../../assets/images/no_element_dark.svg")
    : require("../../assets/images/no_element_light.svg");

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: s(4),
      paddingBottom: s(8),
    },
    count: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    total: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(18),
    },
    divider: {
      marginHorizontal: s(4),
      borderTopWidth: StyleSheet.hairlineWidth,
      borderStyle: "dotted",
      borderColor: colors.text,
    },
    list: {
      marginTop: s(10),
      gap: s(8),
    },
    empty: {
      alignItems: "center",
      paddingVertical: s(20),
    },
    emptyRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: s(8),
    },
    emptyText: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    emptyIcon: {
      width: s(30),
      height: s(21),
      transform: [{ translateY: -s(3) }],
    },
    addButton: {
      paddingHorizontal: s(4),
      paddingTop: s(14),
    },
  });
}

export function CategoriesCard({
  categories,
  color,
  onManageExpenses,
  onAddCategory,
}: CategoriesCardProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const cardColor = color ?? colors.categories;
  const total = totalAmount(categories);
  const addButton = (
    <Pressable accessibilityRole="button" onPress={onAddCategory} style={styles.addButton}>
      <Text style={[styles.emptyText, { color: cardColor }]}>+ Ajouter une catégorie</Text>
    </Pressable>
  );

  if (categories.length === 0) {
    return (
      <BinderCard title="Catégories" color={cardColor}>
        <View style={styles.empty}>
          <View style={styles.emptyRow}>
            <Text style={styles.emptyText}>Aucune catégorie de saisie</Text>
            <Image source={noElement} style={styles.emptyIcon} contentFit="contain" />
          </View>
        </View>
        {addButton}
      </BinderCard>
    );
  }

  return (
    <BinderCard title="Catégories" color={cardColor}>
      <View style={styles.header}>
        <Text style={styles.count}>
          {categories.length} {categories.length > 1 ? "catégories" : "catégorie"}
        </Text>
        <Text style={styles.total}>{formatAmount(total)}</Text>
      </View>
      <View style={styles.list}>
        {categories.map((category) => (
          <CategoryBar
            key={category.id}
            name={category.name}
            amount={formatAmount(categoryAmount(category))}
            ratio={categoryRatio(category, total)}
            expenses={category.expenses}
            onManageExpenses={() => onManageExpenses?.({ id: category.id, name: category.name })}
            color={cardColor}
          />
        ))}
      </View>
      {addButton}
    </BinderCard>
  );
}
