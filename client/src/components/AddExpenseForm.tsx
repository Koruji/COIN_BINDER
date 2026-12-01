import { Image } from "expo-image";
import { ComponentRef, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { createExpense, updateExpense } from "@/api/expenses";
import { Message } from "@/components/Message";
import { icons } from "@/constants/icons";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { scaled, useScale } from "@/hooks/useScale";
import { ExpenseRow } from "@/types/expenses";
import { formatAmount, parseAmount } from "@/utils/amount";
import { blend } from "@/utils/color";
import { actionErrorMessage, AppError, describeError, inputError } from "@/utils/errors";

type AddExpenseFormProps = {
  categoryId: number;
  month: string;
  onCreated: () => void;
  onPendingChange?: (label: string | null) => void;
  editing?: ExpenseRow | null;
  onEditEnd?: () => void;
};

type Failure = {
  error: AppError;
  edit: boolean;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    form: {
      gap: s(8),
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: {
      color: colors.secondaryText,
      fontFamily: fonts.monoBold,
      fontSize: s(12),
    },
    cancel: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
      textDecorationLine: "underline",
    },
    row: {
      flexDirection: "row",
      gap: s(8),
    },
    input: {
      minWidth: 0,
      height: s(40),
      paddingHorizontal: s(10),
      color: colors.text,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
      backgroundColor: blend(colors.secondaryText, colors.card, 0.13),
      borderRadius: s(radii.small),
    },
    labelInput: {
      flex: 2,
    },
    amountInput: {
      flex: 1,
    },
    submit: {
      width: s(40),
      height: s(40),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.categories,
      borderRadius: s(radii.small),
    },
    submitDisabled: {
      opacity: 0.5,
    },
    submitRetry: {
      backgroundColor: colors.danger,
    },
    retryIcon: {
      color: colors.onColor,
      fontFamily: fonts.monoBold,
      fontSize: s(18),
    },
    submitIcon: {
      width: s(20),
      height: s(20),
    },
  });
}

export function AddExpenseForm({
  categoryId,
  month,
  onCreated,
  onPendingChange,
  editing = null,
  onEditEnd,
}: AddExpenseFormProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const showSubmitting = useDelayedFlag(submitting);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const error = failure?.error ?? null;
  const retrying = error !== null && error.kind !== "input" && error.kind !== "missing";

  if (editing && editing.id !== loadedId) {
    setLoadedId(editing.id);
    setLabel(editing.label);
    setAmount(formatAmount(editing.amount));
    setFailure(null);
  } else if (!editing && loadedId !== null) {
    setLoadedId(null);
  }

  function changeLabel(value: string) {
    setLabel(value);
    setFailure(null);
  }

  function changeAmount(value: string) {
    setAmount(value);
    setFailure(null);
  }

  function cancelEdit() {
    setLabel("");
    setAmount("");
    setFailure(null);
    onEditEnd?.();
  }

  async function submit() {
    if (submitting) return;
    const edit = editing !== null;
    if (label.trim() === "") {
      setFailure({ error: inputError("Le libellé est obligatoire"), edit });
      return;
    }
    const parsed = parseAmount(amount);
    if (parsed.error !== null) {
      setFailure({ error: inputError(parsed.error), edit });
      return;
    }
    setSubmitting(true);
    setFailure(null);
    onPendingChange?.(label.trim());
    try {
      if (editing) {
        await updateExpense(editing.id, { label: label.trim(), amount: parsed.amount });
      } else {
        await createExpense({
          category_id: categoryId,
          month,
          label: label.trim(),
          amount: parsed.amount,
        });
      }
      setLabel("");
      setAmount("");
      onEditEnd?.();
      onCreated();
    } catch (e) {
      const described = describeError(e);
      setFailure({ error: described, edit });
      if (described.kind === "timeout") onCreated();
      if (edit && described.kind === "missing") {
        setLabel("");
        setAmount("");
        onEditEnd?.();
        onCreated();
      }
    } finally {
      setSubmitting(false);
      onPendingChange?.(null);
    }
  }

  return (
    <View style={styles.form}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{editing ? "Modifier la dépense" : "Nouvelle dépense"}</Text>
        {editing ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Annuler la modification"
            disabled={submitting}
            onPress={cancelEdit}
            hitSlop={8}
          >
            <Text style={styles.cancel}>Annuler</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Libellé de la dépense"
          style={[styles.input, styles.labelInput]}
          value={label}
          onChangeText={changeLabel}
          placeholder="Libellé (ex: courses)"
          placeholderTextColor={colors.secondaryText}
          enterKeyHint="next"
          submitBehavior="submit"
          onSubmitEditing={() => amountInput.current?.focus()}
          editable={!submitting}
        />
        <TextInput
          ref={amountInput}
          accessibilityLabel="Montant de la dépense"
          style={[styles.input, styles.amountInput]}
          value={amount}
          onChangeText={changeAmount}
          placeholder="Montant"
          placeholderTextColor={colors.secondaryText}
          inputMode="decimal"
          enterKeyHint="done"
          onSubmitEditing={submit}
          editable={!submitting}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            editing
              ? retrying
                ? "Réessayer la modification de la dépense"
                : "Enregistrer la modification"
              : retrying
                ? "Réessayer l’ajout de la dépense"
                : "Ajouter la dépense"
          }
          accessibilityState={{ disabled: submitting }}
          disabled={submitting}
          onPress={submit}
          style={[
            styles.submit,
            retrying && styles.submitRetry,
            showSubmitting && styles.submitDisabled,
          ]}
        >
          {retrying ? (
            <Text style={styles.retryIcon}>↻</Text>
          ) : (
            <Image
              source={editing ? icons.edit : icons.add}
              tintColor={colors.onColor}
              style={styles.submitIcon}
            />
          )}
        </Pressable>
      </View>
      {failure ? (
        <Message
          text={
            failure.edit
              ? actionErrorMessage(
                  failure.error,
                  "Modification impossible.",
                  "Modification non confirmée.",
                )
              : actionErrorMessage(failure.error, "Dépense non ajoutée.", "Ajout non confirmé.")
          }
        />
      ) : null}
    </View>
  );
}
