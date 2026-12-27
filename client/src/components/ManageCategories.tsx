import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { createCategory, deleteCategory, updateCategory } from "@/api/categories";
import { updateExpense } from "@/api/expenses";
import { AddCategoryForm, CategoryFailure } from "@/components/AddCategoryForm";
import { CoinLoader } from "@/components/CoinLoader";
import { Message } from "@/components/Message";
import { icons } from "@/constants/icons";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { scaled, useScale } from "@/hooks/useScale";
import { CategoryRow } from "@/types/categories";
import {
  findMandatoryCategory,
  formatExpenseCount,
  isMandatoryCategory,
  MANDATORY_CATEGORY,
  validateCategoryLabel,
} from "@/utils/categories";
import {
  actionErrorMessage,
  AppError,
  describeError,
  errorDetail,
  retryLabel,
} from "@/utils/errors";
import { formatMonthShort, isInPeriod, Period, toIsoMonth } from "@/utils/period";

type ManageCategoriesProps = {
  categories: CategoryRow[];
  period: Period;
  onChanged: () => void;
};

type Running = "move" | "delete" | number;

type Failure = {
  kind: Running;
  error: AppError;
};

function rowFailureLabel(error: AppError) {
  const status = error.kind === "timeout" ? "Non confirmé" : "Échec";
  return `${status} · ${error.kind === "missing" ? "Actualiser" : "Réessayer"}`;
}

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
    failedRow: {
      borderColor: colors.danger,
    },
    failedText: {
      color: colors.danger,
    },
    retryText: {
      textDecorationLine: "underline",
    },
    alertIcon: {
      width: s(14),
      height: s(14),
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
    nameLine: {
      flexDirection: "row",
      flexWrap: "wrap",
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
    actions: {
      flexDirection: "row",
      alignItems: "center",
      marginRight: -s(6),
    },
    action: {
      padding: s(6),
    },
    actionIcon: {
      width: s(16),
      height: s(16),
    },
    editRow: {
      flexDirection: "column",
      alignItems: "stretch",
      justifyContent: "center",
      gap: s(6),
      paddingVertical: s(10),
    },
    editLine: {
      flexDirection: "row",
      alignItems: "center",
      gap: s(8),
    },
    editInput: {
      flex: 1,
      minWidth: 0,
      height: s(40),
      paddingHorizontal: s(12),
      color: colors.text,
      fontFamily: fonts.monoBold,
      fontSize: s(14),
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: s(radii.small),
    },
    editButton: {
      width: s(40),
      height: s(40),
      alignItems: "center",
      justifyContent: "center",
      borderRadius: s(radii.small),
    },
    confirmButton: {
      backgroundColor: colors.categories,
    },
    cancelButton: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    editButtonIcon: {
      width: s(18),
      height: s(18),
    },
    editingLine: {
      flexDirection: "row",
      alignItems: "center",
      gap: s(4),
    },
    editingIcon: {
      width: s(11),
      height: s(11),
    },
    editingText: {
      color: colors.categories,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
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
  const [failure, setFailure] = useState<Failure | null>(null);
  const [addFailure, setAddFailure] = useState<CategoryFailure | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);
  const busy = running !== null;
  const showBusy = useDelayedFlag(busy);
  const shownRunning = showBusy ? running : null;
  const showAdding = useDelayedFlag(adding !== null);
  const showRenaming = useDelayedFlag(renaming);
  const manageable = categories.filter((category) => !isMandatoryCategory(category.name));
  const otherMonthsCount =
    pending?.expenses.filter((expense) => !isInPeriod(expense.month, period)).length ?? 0;

  async function run(kind: Running, action: () => Promise<void>) {
    setRunning(kind);
    setFailure(null);
    setAddFailure(null);
    try {
      await action();
      setPending(null);
      onChanged();
    } catch (e) {
      const error = describeError(e);
      setFailure({ kind, error });
      if (kind === "move" || error.kind === "timeout") onChanged();
    } finally {
      setRunning(null);
    }
  }

  function refresh() {
    setPending(null);
    setFailure(null);
    onChanged();
  }

  function startEdit(category: CategoryRow) {
    if (renaming) return;
    setEditingId(category.id);
    setDraft(category.name);
    setRenameError(null);
    setFailure(null);
  }

  function stopEdit() {
    if (renaming) return;
    setEditingId(null);
    setRenameError(null);
  }

  function changeDraft(value: string) {
    setDraft(value);
    setRenameError(null);
  }

  async function submitRename(category: CategoryRow) {
    if (renaming) return;
    const invalid = validateCategoryLabel(draft);
    if (invalid) {
      setRenameError(invalid);
      return;
    }
    const label = draft.trim();
    if (isMandatoryCategory(label)) {
      setRenameError(`Le nom « ${MANDATORY_CATEGORY} » est réservé`);
      return;
    }
    if (label === category.name) {
      stopEdit();
      return;
    }
    setRenaming(true);
    setRenameError(null);
    try {
      await updateCategory(category.id, { label });
      setEditingId(null);
      onChanged();
    } catch (e) {
      const error = describeError(e);
      setRenameError(actionErrorMessage(error, "Renommage impossible.", "Renommage non confirmé."));
      if (error.kind === "missing" || error.kind === "timeout") onChanged();
    } finally {
      setRenaming(false);
    }
  }

  function askDelete(category: CategoryRow) {
    if (failure?.kind === category.id && failure.error.kind === "missing") {
      refresh();
      return;
    }
    setFailure(null);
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

  const choiceError = failure && typeof failure.kind !== "number" ? failure : null;
  const failedCategory = manageable.find((category) => category.id === failure?.kind);

  function changePending(label: string | null) {
    setAdding(label);
    if (label !== null) setFailure(null);
  }

  function choose(kind: "move" | "delete", action: () => void) {
    if (choiceError?.kind === kind && choiceError.error.kind === "missing") {
      refresh();
      return;
    }
    action();
  }

  function choiceLabel(kind: "move" | "delete", label: string, retry: string) {
    return retryLabel(choiceError?.kind === kind ? choiceError.error : null, label, retry);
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
          onPress={() => choose("move", () => moveAndDelete(pending))}
          style={styles.choice}
        >
          {shownRunning === "move" ? <CoinLoader size={28} /> : null}
          <Text style={styles.choiceText}>
            {shownRunning === "move"
              ? "Déplacement…"
              : choiceLabel("move", `Déplacer vers ${MANDATORY_CATEGORY}`, "Réessayer le déplacement")}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => choose("delete", () => removeWithExpenses(pending))}
          style={[styles.choice, styles.choiceDanger]}
        >
          {shownRunning === "delete" ? <CoinLoader size={28} /> : null}
          <Text style={styles.choiceText}>
            {shownRunning === "delete"
              ? "Suppression…"
              : choiceLabel("delete", "Supprimer les dépenses", "Réessayer la suppression")}
          </Text>
        </Pressable>
        {choiceError ? (
          <Message
            text={
              choiceError.kind === "move"
                ? actionErrorMessage(
                    choiceError.error,
                    "Déplacement non terminé : une partie des dépenses a pu être déplacée.",
                    "Déplacement non confirmé.",
                  )
                : actionErrorMessage(
                    choiceError.error,
                    "Suppression impossible.",
                    "Suppression non confirmée.",
                  )
            }
          />
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AddCategoryForm
        onCreated={onChanged}
        onPendingChange={changePending}
        onFailureChange={setAddFailure}
        reservedLabel={MANDATORY_CATEGORY}
        month={toIsoMonth(period)}
      />
      <Text style={styles.section}>Catégories existantes</Text>
      <View style={styles.rows}>
        {manageable.length === 0 ? (
          !showAdding && !addFailure ? (
            <Text style={styles.empty}>Aucune catégorie à gérer</Text>
          ) : null
        ) : (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {manageable.map((category) => {
              const rowFailed = failure?.kind === category.id && failure.error.kind !== "input";
              const deleting = shownRunning === category.id;

              if (category.id === editingId) {
                return (
                  <View key={category.id} style={[styles.row, styles.pendingRow, styles.editRow]}>
                    <View style={styles.editLine}>
                      <TextInput
                        accessibilityLabel={`Nouveau nom de ${category.name}`}
                        style={styles.editInput}
                        value={draft}
                        onChangeText={changeDraft}
                        autoFocus
                        returnKeyType="done"
                        editable={!renaming}
                        onSubmitEditing={() => submitRename(category)}
                      />
                      {showRenaming ? (
                        <CoinLoader size={28} />
                      ) : (
                        <>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Valider le nouveau nom de ${category.name}`}
                            disabled={renaming}
                            onPress={() => submitRename(category)}
                            style={[styles.editButton, styles.confirmButton]}
                          >
                            <Image
                              source={icons.confirm}
                              tintColor={colors.onColor}
                              style={styles.editButtonIcon}
                            />
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Annuler la modification de ${category.name}`}
                            disabled={renaming}
                            onPress={stopEdit}
                            style={[styles.editButton, styles.cancelButton]}
                          >
                            <Image
                              source={icons.close}
                              tintColor={colors.text}
                              style={styles.editButtonIcon}
                            />
                          </Pressable>
                        </>
                      )}
                    </View>
                    <View style={styles.editingLine}>
                      <Image
                        source={icons.edit}
                        tintColor={colors.categories}
                        style={styles.editingIcon}
                      />
                      <Text style={styles.editingText}>
                        {showRenaming ? "Modification…" : "En modification"}
                      </Text>
                    </View>
                  </View>
                );
              }

              return (
                <View key={category.id} style={styles.row}>
                  <View style={styles.rowInfo}>
                    <View style={styles.nameLine}>
                      <Text style={styles.name}>{category.name}</Text>
                      {category.month ? (
                        <View style={styles.tag}>
                          <Text style={styles.tagText}>{formatMonthShort(category.month)}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.count}>{formatExpenseCount(category.expenses.length)}</Text>
                  </View>
                  {deleting || rowFailed ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        rowFailed && failure
                          ? `${rowFailureLabel(failure.error)} : ${category.name}`
                          : `Supprimer ${category.name}`
                      }
                      disabled={busy}
                      onPress={() => askDelete(category)}
                      hitSlop={8}
                    >
                      {deleting ? (
                        <View style={styles.deleting}>
                          <CoinLoader size={22} />
                          <Text style={styles.deleteText}>Suppression…</Text>
                        </View>
                      ) : failure ? (
                        <View style={styles.deleting}>
                          <Image
                            source={icons.alert}
                            tintColor={colors.danger}
                            style={styles.alertIcon}
                          />
                          <Text style={[styles.deleteText, styles.retryText]}>
                            {rowFailureLabel(failure.error)}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  ) : (
                    <View style={[styles.actions, showBusy && styles.deleteDisabled]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Renommer ${category.name}`}
                        disabled={busy || renaming}
                        onPress={() => startEdit(category)}
                        style={styles.action}
                      >
                        <Image source={icons.edit} tintColor={colors.text} style={styles.actionIcon} />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Supprimer ${category.name}`}
                        disabled={busy}
                        onPress={() => askDelete(category)}
                        style={styles.action}
                      >
                        <Image
                          source={icons.trash}
                          tintColor={colors.danger}
                          style={styles.actionIcon}
                        />
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}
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
        {addFailure ? (
          <View style={[styles.row, styles.pendingRow, styles.failedRow]}>
            <View style={styles.rowInfo}>
              <Text style={styles.name}>{addFailure.label}</Text>
              <Text style={[styles.count, styles.failedText]}>
                {addFailure.error.kind === "timeout" ? "Ajout non confirmé" : "Échec de l’ajout"}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Réessayer l’ajout de ${addFailure.label}`}
              onPress={addFailure.retry}
              hitSlop={8}
            >
              <Text style={[styles.deleteText, styles.retryText]}>Réessayer</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      {addFailure ? <Message text={errorDetail(addFailure.error)} /> : null}
      {failure && failedCategory ? <Message text={errorDetail(failure.error)} /> : null}
      {renameError ? <Message text={renameError} /> : null}
    </View>
  );
}
