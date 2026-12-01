import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { deleteExpense } from "@/api/expenses";
import { AddExpenseForm } from "@/components/AddExpenseForm";
import { CoinLoader } from "@/components/CoinLoader";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { icons } from "@/constants/icons";
import { DEFAULT_SCHEME, fonts, Palette, radii, useColors } from "@/constants/theme";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { scaled, useScale } from "@/hooks/useScale";
import { CategoryRow } from "@/types/categories";
import { ExpenseRow } from "@/types/expenses";
import { formatAmount } from "@/utils/amount";
import { formatExpenseCount } from "@/utils/categories";
import { blend } from "@/utils/color";
import { actionErrorMessage, AppError, describeError, retryLabel } from "@/utils/errors";
import { formatPeriod, Period, toIsoMonth } from "@/utils/period";

type ManageExpensesProps = {
  category: CategoryRow;
  period: Period;
  onChanged: () => void;
};

const noElement =
  DEFAULT_SCHEME === "dark"
    ? require("../../assets/images/no_element_dark.svg")
    : require("../../assets/images/no_element_light.svg");

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    container: {
      gap: s(10),
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: s(8),
    },
    count: {
      color: colors.secondaryText,
      fontFamily: fonts.monoBold,
      fontSize: s(12),
    },
    period: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    total: {
      color: colors.secondaryText,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(18),
    },
    divider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderStyle: "dotted",
      borderColor: colors.text,
    },
    list: {
      maxHeight: s(220),
    },
    listContent: {
      gap: s(8),
    },
    row: {
      minHeight: s(40),
      flexDirection: "row",
      alignItems: "center",
      gap: s(12),
      paddingHorizontal: s(10),
      paddingVertical: s(8),
      backgroundColor: blend(colors.secondaryText, colors.card, 0.13),
      borderRadius: s(radii.small),
    },
    pendingRow: {
      backgroundColor: "transparent",
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.categories,
    },
    label: {
      flex: 1,
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    amount: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    editingText: {
      color: colors.categories,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    icon: {
      width: s(16),
      height: s(16),
    },
    empty: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: s(14),
      paddingVertical: s(14),
    },
    emptyText: {
      color: colors.secondaryText,
      fontFamily: fonts.title,
      fontSize: s(12),
    },
    emptyIcon: {
      width: s(30),
      height: s(21),
      transform: [{ translateY: -s(3) }],
    },
  });
}

export function ManageExpenses({ category, period, onChanged }: ManageExpensesProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const [pending, setPending] = useState<ExpenseRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const showAdding = useDelayedFlag(adding !== null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const editing = category.expenses.find((expense) => expense.id === editingId) ?? null;
  const [error, setError] = useState<AppError | null>(null);

  function askDelete(expense: ExpenseRow) {
    setError(null);
    setPending(expense);
  }

  async function confirmDelete() {
    if (!pending || deleting) return;
    if (error?.kind === "missing") {
      setPending(null);
      onChanged();
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await deleteExpense(pending.id);
      setPending(null);
      onChanged();
    } catch (e) {
      const failure = describeError(e);
      setError(failure);
      if (failure.kind === "timeout") onChanged();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.count}>{formatExpenseCount(category.expenses.length)}</Text>
          <Text style={styles.period}>{formatPeriod(period)}</Text>
        </View>
        <Text style={styles.total}>{formatAmount(category.amount)}</Text>
      </View>
      <View style={styles.divider} />
      {category.expenses.length === 0 ? (
        !showAdding ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Aucune dépense de saisie</Text>
            <Image source={noElement} style={styles.emptyIcon} contentFit="contain" />
          </View>
        ) : null
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          nestedScrollEnabled
        >
          {category.expenses.map((expense) =>
            expense.id === editing?.id ? (
              <View key={expense.id} style={[styles.row, styles.pendingRow]}>
                <Text style={styles.label} numberOfLines={1}>
                  {showAdding ? adding : expense.label}
                </Text>
                {showAdding ? (
                  <>
                    <CoinLoader size={22} />
                    <Text style={styles.amount}>Modification…</Text>
                  </>
                ) : (
                  <>
                    <Image source={icons.edit} tintColor={colors.categories} style={styles.icon} />
                    <Text style={styles.editingText}>En modification</Text>
                  </>
                )}
              </View>
            ) : (
              <View key={expense.id} style={styles.row}>
                <Text style={styles.label} numberOfLines={1}>
                  {expense.label}
                </Text>
                <Text style={styles.amount}>{formatAmount(expense.amount)}</Text>
                <Image source={icons.transfer} tintColor={colors.text} style={styles.icon} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Modifier ${expense.label}`}
                  disabled={adding !== null}
                  onPress={() => setEditingId(expense.id)}
                  hitSlop={8}
                >
                  <Image source={icons.edit} tintColor={colors.text} style={styles.icon} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Supprimer ${expense.label}`}
                  onPress={() => askDelete(expense)}
                  hitSlop={8}
                >
                  <Image source={icons.trash} tintColor={colors.danger} style={styles.icon} />
                </Pressable>
              </View>
            ),
          )}
        </ScrollView>
      )}
      {showAdding && !editing ? (
        <View style={[styles.row, styles.pendingRow]}>
          <Text style={styles.label} numberOfLines={1}>
            {adding}
          </Text>
          <CoinLoader size={22} />
          <Text style={styles.amount}>Ajout…</Text>
        </View>
      ) : null}
      <View style={styles.divider} />
      <AddExpenseForm
        categoryId={category.id}
        month={toIsoMonth(period)}
        onCreated={onChanged}
        onPendingChange={setAdding}
        editing={editing}
        onEditEnd={() => setEditingId(null)}
      />
      <ConfirmDialog
        visible={pending !== null}
        title="Supprimer la dépense ?"
        message={
          pending
            ? `La dépense « ${pending.label} » de ${formatAmount(pending.amount)} sera définitivement supprimée.`
            : ""
        }
        confirmLabel={retryLabel(error, "Supprimer")}
        busyLabel="Suppression…"
        busy={deleting}
        error={
          error
            ? actionErrorMessage(error, "Suppression impossible.", "Suppression non confirmée.")
            : null
        }
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </View>
  );
}
