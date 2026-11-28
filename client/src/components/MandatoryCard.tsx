import { Image } from "expo-image";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { BinderCard } from "@/components/BinderCard";
import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";
import { ExpenseRow } from "@/types/expenses";
import { formatAmount } from "@/utils/amount";

type MandatoryCardProps = {
  expenses: ExpenseRow[];
  color?: string;
  onAddExpense?: () => void;
  onDeleteExpense?: (expense: ExpenseRow) => void;
};

const removeIcon = require("../../assets/images/close-circle.svg");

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
    title: {
      color: colors.text,
      fontFamily: fonts.monoBold,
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
      marginTop: s(8),
    },
    expense: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: s(4),
      paddingVertical: s(7),
    },
    label: {
      flex: 1,
      color: colors.text,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
    },
    amount: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
    },
    remove: {
      marginLeft: s(8),
    },
    removeIcon: {
      width: s(14),
      height: s(14),
    },
  });
}

export function MandatoryCard({
  expenses,
  color,
  onAddExpense,
  onDeleteExpense,
}: MandatoryCardProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);

  return (
    <BinderCard
      title="Obligatoire"
      color={color ?? colors.mandatory}
      actionLabel="+ Ajouter une dépense obligatoire"
      onAction={onAddExpense}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Total dépenses</Text>
        <Text style={styles.total}>{formatAmount(total)}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.list}>
        {expenses.map((expense) => (
          <View key={expense.id} style={styles.expense}>
            <Text style={styles.label} numberOfLines={1}>
              {expense.label}
            </Text>
            <Text style={styles.amount}>{formatAmount(expense.amount)}</Text>
            <Pressable
              onPress={() => onDeleteExpense?.(expense)}
              style={styles.remove}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Supprimer ${expense.label}`}
            >
              <Image
                source={removeIcon}
                tintColor={colors.secondaryText}
                style={styles.removeIcon}
              />
            </Pressable>
          </View>
        ))}
      </View>
    </BinderCard>
  );
}
