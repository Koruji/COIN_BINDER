import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { createCategory, deleteCategory } from "@/api/categories";
import { updateExpense } from "@/api/expenses";
import { AddCategoryForm } from "@/components/AddCategoryForm";
import { Message } from "@/components/Message";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";
import { CategoryRow } from "@/types/categories";
import {
  findMandatoryCategory,
  formatExpenseCount,
  isMandatoryCategory,
  MANDATORY_CATEGORY,
} from "@/utils/categories";
import { isInPeriod, Period } from "@/utils/period";

type ManageCategoriesProps = {
  categories: CategoryRow[];
  period: Period;
  onChanged: () => void;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    container: {
      gap: s(14),
    },
    section: {
      color: colors.text,
      fontFamily: fonts.monoBold,
      fontSize: s(12),
    },
    list: {
      maxHeight: s(240),
    },
    listContent: {
      gap: s(8),
    },
    row: {
      minHeight: s(44),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: s(8),
      paddingHorizontal: s(12),
      paddingVertical: s(8),
      backgroundColor: colors.background,
      borderRadius: s(radii.small),
    },
    rowInfo: {
      flex: 1,
    },
    name: {
      color: colors.text,
      fontFamily: fonts.monoBold,
      fontSize: s(13),
    },
    count: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
    },
    deleteText: {
      color: colors.danger,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    empty: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    confirm: {
      gap: s(10),
    },
    confirmText: {
      color: colors.text,
      fontFamily: fonts.monoRegular,
      fontSize: s(13),
    },
    confirmName: {
      fontFamily: fonts.monoBold,
    },
    choice: {
      minHeight: s(40),
      paddingHorizontal: s(12),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.categories,
      borderRadius: s(radii.small),
    },
    choiceDanger: {
      backgroundColor: colors.danger,
    },
    choiceText: {
      color: colors.onColor,
      fontFamily: fonts.monoBold,
      fontSize: s(12),
    },
  });
}

export function ManageCategories({ categories, period, onChanged }: ManageCategoriesProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const [pending, setPending] = useState<CategoryRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const manageable = categories.filter((category) => !isMandatoryCategory(category.name));
  const otherMonthsCount =
    pending?.expenses.filter((expense) => !isInPeriod(expense.month, period)).length ?? 0;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setPending(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  function askDelete(category: CategoryRow) {
    setError(null);
    if (category.expenses.length === 0) {
      run(() => deleteCategory(category.id));
      return;
    }
    setPending(category);
  }

  function moveAndDelete(category: CategoryRow) {
    return run(async () => {
      const mandatoryId =
        findMandatoryCategory(categories)?.id ??
        (await createCategory({ label: MANDATORY_CATEGORY })).id;
      await Promise.all(
        category.expenses.map((expense) =>
          updateExpense(expense.id, {
            label: expense.label,
            amount: expense.amount,
            category_id: mandatoryId,
          }),
        ),
      );
      await deleteCategory(category.id);
    });
  }

  function removeWithExpenses(category: CategoryRow) {
    return run(() => deleteCategory(category.id));
  }

  if (pending) {
    return (
      <View style={styles.confirm}>
        <Text style={styles.confirmText}>
          <Text style={styles.confirmName}>{pending.name}</Text> contient{" "}
          {formatExpenseCount(pending.expenses.length)}. Que faire de ces dépenses ?
        </Text>
        {otherMonthsCount > 0 ? (
          <Message
            variant="warning"
            text={
              otherMonthsCount > 1
                ? `${formatExpenseCount(otherMonthsCount)} sur d'autres mois seront aussi concernées par ce choix.`
                : `${formatExpenseCount(otherMonthsCount)} sur un autre mois sera aussi concernée par ce choix.`
            }
          />
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => moveAndDelete(pending)}
          style={styles.choice}
        >
          <Text style={styles.choiceText}>Déplacer vers {MANDATORY_CATEGORY}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => removeWithExpenses(pending)}
          style={[styles.choice, styles.choiceDanger]}
        >
          <Text style={styles.choiceText}>Supprimer les dépenses</Text>
        </Pressable>
        {busy ? <ActivityIndicator color={colors.text} /> : null}
        {error ? <Message text={error} /> : null}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AddCategoryForm onCreated={onChanged} reservedLabel={MANDATORY_CATEGORY} />
      <Text style={styles.section}>Catégories existantes</Text>
      {manageable.length === 0 ? (
        <Text style={styles.empty}>Aucune catégorie à gérer</Text>
      ) : (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {manageable.map((category) => (
            <View key={category.id} style={styles.row}>
              <View style={styles.rowInfo}>
                <Text style={styles.name}>{category.name}</Text>
                <Text style={styles.count}>{formatExpenseCount(category.expenses.length)}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Supprimer ${category.name}`}
                disabled={busy}
                onPress={() => askDelete(category)}
                hitSlop={8}
              >
                <Text style={styles.deleteText}>Supprimer</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
      {error ? <Message text={error} /> : null}
    </View>
  );
}
