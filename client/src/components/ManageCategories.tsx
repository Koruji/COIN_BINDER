import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { createCategory, deleteCategory } from "@/api/categories";
import { updateExpense } from "@/api/expenses";
import { AddCategoryForm } from "@/components/AddCategoryForm";
import { CoinLoader } from "@/components/CoinLoader";
import { Message } from "@/components/Message";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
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

type Running = "move" | "delete" | number;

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
    rows: {
      gap: s(8),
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
    pendingRow: {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.categories,
    },
    rowInfo: {
      flex: 1,
    },
    deleting: {
      flexDirection: "row",
      alignItems: "center",
      gap: s(6),
    },
    deleteDisabled: {
      opacity: 0.45,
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
      flexDirection: "row",
      gap: s(8),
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
  const [running, setRunning] = useState<Running | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = running !== null;
  const showBusy = useDelayedFlag(busy);
  const shownRunning = showBusy ? running : null;
  const showAdding = useDelayedFlag(adding !== null);
  const manageable = categories.filter((category) => !isMandatoryCategory(category.name));
  const otherMonthsCount =
    pending?.expenses.filter((expense) => !isInPeriod(expense.month, period)).length ?? 0;

  async function run(kind: Running, action: () => Promise<void>) {
    setRunning(kind);
    setError(null);
    try {
      await action();
      setPending(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setRunning(null);
    }
  }

  function askDelete(category: CategoryRow) {
    setError(null);
    if (category.expenses.length === 0) {
      run(category.id, () => deleteCategory(category.id));
      return;
    }
    setPending(category);
  }

  function moveAndDelete(category: CategoryRow) {
    return run("move", async () => {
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
    return run("delete", () => deleteCategory(category.id));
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
          {shownRunning === "move" ? <CoinLoader size={28} /> : null}
          <Text style={styles.choiceText}>
            {shownRunning === "move" ? "Déplacement…" : `Déplacer vers ${MANDATORY_CATEGORY}`}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => removeWithExpenses(pending)}
          style={[styles.choice, styles.choiceDanger]}
        >
          {shownRunning === "delete" ? <CoinLoader size={28} /> : null}
          <Text style={styles.choiceText}>
            {shownRunning === "delete" ? "Suppression…" : "Supprimer les dépenses"}
          </Text>
        </Pressable>
        {error ? <Message text={error} /> : null}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AddCategoryForm
        onCreated={onChanged}
        onPendingChange={setAdding}
        reservedLabel={MANDATORY_CATEGORY}
      />
      <Text style={styles.section}>Catégories existantes</Text>
      <View style={styles.rows}>
        {manageable.length === 0 ? (
          !showAdding ? (
            <Text style={styles.empty}>Aucune catégorie à gérer</Text>
          ) : null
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
                  {shownRunning === category.id ? (
                    <View style={styles.deleting}>
                      <CoinLoader size={22} />
                      <Text style={styles.deleteText}>Suppression…</Text>
                    </View>
                  ) : (
                    <Text style={[styles.deleteText, showBusy && styles.deleteDisabled]}>
                      Supprimer
                    </Text>
                  )}
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}
        {showAdding ? (
          <View style={[styles.row, styles.pendingRow]}>
            <View style={styles.rowInfo}>
              <Text style={styles.name}>{adding}</Text>
              <Text style={styles.count}>Ajout…</Text>
            </View>
            <CoinLoader />
          </View>
        ) : null}
      </View>
      {error ? <Message text={error} /> : null}
    </View>
  );
}
