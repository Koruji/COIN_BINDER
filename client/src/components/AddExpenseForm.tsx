import { Image } from "expo-image";
import { ComponentRef, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { createExpense } from "@/api/expenses";
import { Message } from "@/components/Message";
import { icons } from "@/constants/icons";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { scaled, useScale } from "@/hooks/useScale";
import { parseAmount } from "@/utils/amount";
import { blend } from "@/utils/color";
import { actionErrorMessage, AppError, describeError, inputError } from "@/utils/errors";

type AddExpenseFormProps = {
  categoryId: number;
  month: string;
  onCreated: () => void;
  onPendingChange?: (label: string | null) => void;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    form: {
      gap: s(8),
    },
    title: {
      color: colors.secondaryText,
      fontFamily: fonts.monoBold,
      fontSize: s(12),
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
}: AddExpenseFormProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const showSubmitting = useDelayedFlag(submitting);
  const [error, setError] = useState<AppError | null>(null);
  const retrying = error !== null && error.kind !== "input";

  function changeLabel(value: string) {
    setLabel(value);
    setError(null);
  }

  function changeAmount(value: string) {
    setAmount(value);
    setError(null);
  }

  async function submit() {
    if (submitting) return;
    if (label.trim() === "") {
      setError(inputError("Le libellé est obligatoire"));
      return;
    }
    const parsed = parseAmount(amount);
    if (parsed.error !== null) {
      setError(inputError(parsed.error));
      return;
    }
    setSubmitting(true);
    setError(null);
    onPendingChange?.(label.trim());
    try {
      await createExpense({
        category_id: categoryId,
        month,
        label: label.trim(),
        amount: parsed.amount,
      });
      setLabel("");
      setAmount("");
      onCreated();
    } catch (e) {
      const failure = describeError(e);
      setError(failure);
      if (failure.kind === "timeout") onCreated();
    } finally {
      setSubmitting(false);
      onPendingChange?.(null);
    }
  }

  return (
    <View style={styles.form}>
      <Text style={styles.title}>Nouvelle dépense</Text>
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
          accessibilityLabel={retrying ? "Réessayer l’ajout de la dépense" : "Ajouter la dépense"}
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
            <Image source={icons.add} tintColor={colors.onColor} style={styles.submitIcon} />
          )}
        </Pressable>
      </View>
      {error ? (
        <Message text={actionErrorMessage(error, "Dépense non ajoutée.", "Ajout non confirmé.")} />
      ) : null}
    </View>
  );
}
