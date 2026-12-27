import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { deleteExpense, updateExpense } from "@/api/expenses";
import { AddExpenseForm } from "@/components/AddExpenseForm";
import { CoinLoader } from "@/components/CoinLoader";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Message } from "@/components/Message";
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
  categories: CategoryRow[];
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
    countLine: {
      flexDirection: "row",
      alignItems: "center",
      gap: s(6),
    },
    tag: {
      paddingHorizontal: s(7),
      paddingVertical: s(1),
      borderWidth: 1,
      borderColor: colors.categories,
      borderRadius: s(99),
    },
    tagText: {
      color: colors.categories,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(10),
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
    actions: {
      flexDirection: "row",
      marginRight: -s(6),
    },
    action: {
      padding: s(6),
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
    pickerText: {
      color: colors.text,
      fontFamily: fonts.monoRegular,
      fontSize: s(13),
    },
    pickerName: {
      fontFamily: fonts.monoBold,
    },
    target: {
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
    targetName: {
      color: colors.text,
      fontFamily: fonts.monoBold,
      fontSize: s(13),
    },
    targetCount: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
    },
    cancel: {
      minHeight: s(40),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.categories,
      borderRadius: s(radii.small),
    },
    cancelText: {
      color: colors.onColor,
      fontFamily: fonts.monoBold,
      fontSize: s(12),
    },
    emptyIcon: {
      width: s(30),
      height: s(21),
      transform: [{ translateY: -s(3) }],
    },
  });
}

export function ManageExpenses({ category, categories, period, onChanged }: ManageExpensesProps) {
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
  const [moving, setMoving] = useState<ExpenseRow | null>(null);
  const [moveTarget, setMoveTarget] = useState<number | null>(null);
  const [moveError, setMoveError] = useState<AppError | null>(null);
  const showMoving = useDelayedFlag(moveTarget !== null);
  const targets = categories.filter((other) => other.id !== category.id);

  function askMove(expense: ExpenseRow) {
    setMoveError(null);
    setMoving(expense);
  }

  function cancelMove() {
    if (moveTarget !== null) return;
    setMoving(null);
    setMoveError(null);
  }

  async function moveTo(target: CategoryRow) {
    if (!moving || moveTarget !== null) return;
    setMoveTarget(target.id);
    setMoveError(null);
    try {
      await updateExpense(moving.id, {
        label: moving.label,
        amount: moving.amount,
        category_id: target.id,
      });
      setMoving(null);
      onChanged();
    } catch (e) {
      const failure = describeError(e);
      setMoveError(failure);
      if (failure.kind === "missing" || failure.kind === "timeout") onChanged();
    } finally {
      setMoveTarget(null);
    }
  }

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

  if (moving) {
    return (
      <View style={styles.container}>
        <Text style={styles.pickerText}>
          Déplacer <Text style={styles.pickerName}>{moving.label}</Text> (
          {formatAmount(moving.amount)}) vers quelle catégorie ?
        </Text>
        {targets.length === 0 ? (
          <Text style={styles.count}>Aucune autre catégorie disponible</Text>
        ) : (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {targets.map((target) => (
              <Pressable
                key={target.id}
                accessibilityRole="button"
                accessibilityLabel={`Déplacer vers ${target.name}`}
                disabled={moveTarget !== null}
                onPress={() => moveTo(target)}
                style={styles.target}
              >
                <View>
                  <Text style={styles.targetName}>{target.name}</Text>
                  <Text style={styles.targetCount}>
                    {formatExpenseCount(target.expenses.length)}
                  </Text>
                </View>
                {showMoving && moveTarget === target.id ? <CoinLoader size={22} /> : null}
              </Pressable>
            ))}
          </ScrollView>
        )}
        {moveError ? (
          <Message
            text={actionErrorMessage(
              moveError,
              "Déplacement impossible.",
              "Déplacement non confirmé.",
            )}
          />
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Annuler le déplacement"
          disabled={moveTarget !== null}
          onPress={cancelMove}
          style={styles.cancel}
        >
          <Text style={styles.cancelText}>Annuler</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <View style={styles.countLine}>
            <Text style={styles.count}>{formatExpenseCount(category.expenses.length)}</Text>
            {category.month ? (
              <View style={styles.tag}>
                <Text style={styles.tagText}>Ponctuelle</Text>
              </View>
            ) : null}
          </View>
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
          keyboardShouldPersistTaps="handled"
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
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Changer la catégorie de ${expense.label}`}
                    disabled={adding !== null}
                    onPress={() => askMove(expense)}
                    style={styles.action}
                  >
                    <Image source={icons.transfer} tintColor={colors.text} style={styles.icon} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Modifier ${expense.label}`}
                    disabled={adding !== null}
                    onPress={() => setEditingId(expense.id)}
                    style={styles.action}
                  >
                    <Image source={icons.edit} tintColor={colors.text} style={styles.icon} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Supprimer ${expense.label}`}
                    onPress={() => askDelete(expense)}
                    style={styles.action}
                  >
                    <Image source={icons.trash} tintColor={colors.danger} style={styles.icon} />
                  </Pressable>
                </View>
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
