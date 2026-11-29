import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { createCategory } from "@/api/categories";
import { Message } from "@/components/Message";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { scaled, useScale } from "@/hooks/useScale";
import { validateCategoryLabel } from "@/utils/categories";
import { AppError, describeError, errorDetail } from "@/utils/errors";

export type CategoryFailure = {
  label: string;
  error: AppError;
  retry: () => void;
};

type AddCategoryFormProps = {
  onCreated: () => void;
  onPendingChange?: (label: string | null) => void;
  onFailureChange?: (failure: CategoryFailure | null) => void;
  reservedLabel?: string;
  color?: string;
};

function createStyles(scale: number, color: string, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    form: {
      gap: s(10),
    },
    label: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    input: {
      height: s(40),
      paddingHorizontal: s(12),
      color: colors.text,
      fontFamily: fonts.monoRegular,
      fontSize: s(14),
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: s(radii.small),
    },
    submit: {
      alignSelf: "flex-end",
      minWidth: s(110),
      height: s(38),
      paddingHorizontal: s(16),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: color,
      borderRadius: s(radii.small),
    },
    submitDisabled: {
      opacity: 0.5,
    },
    submitLabel: {
      color: colors.onColor,
      fontFamily: fonts.monoBold,
      fontSize: s(13),
    },
  });
}

export function AddCategoryForm({
  onCreated,
  onPendingChange,
  onFailureChange,
  reservedLabel,
  color,
}: AddCategoryFormProps) {
  const scale = useScale();
  const colors = useColors();
  const formColor = color ?? colors.categories;
  const styles = useMemo(
    () => createStyles(scale, formColor, colors),
    [scale, formColor, colors],
  );
  const [label, setLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const showSubmitting = useDelayedFlag(submitting);
  const [error, setError] = useState<string | null>(null);

  function changeLabel(value: string) {
    setLabel(value);
    setError(null);
    onFailureChange?.(null);
  }

  async function submit() {
    if (submitting) return;
    const invalid = validateCategoryLabel(label);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (reservedLabel && label.trim().toLowerCase() === reservedLabel.toLowerCase()) {
      setError(`Le nom « ${reservedLabel} » est réservé`);
      return;
    }
    setSubmitting(true);
    setError(null);
    onFailureChange?.(null);
    onPendingChange?.(label.trim());
    try {
      await createCategory({ label: label.trim() });
      setLabel("");
      onCreated();
    } catch (e) {
      const failure = describeError(e);
      if (failure.kind !== "input" && onFailureChange) {
        onFailureChange({ label: label.trim(), error: failure, retry: submit });
      } else {
        setError(errorDetail(failure));
      }
      if (failure.kind === "timeout") onCreated();
    } finally {
      setSubmitting(false);
      onPendingChange?.(null);
    }
  }

  return (
    <View style={styles.form}>
      <Text style={styles.label}>Nom de la catégorie</Text>
      <TextInput
        accessibilityLabel="Nom de la catégorie"
        style={styles.input}
        value={label}
        onChangeText={changeLabel}
        placeholder="Ex : Abonnements"
        placeholderTextColor={colors.secondaryText}
        returnKeyType="done"
        editable={!submitting}
        onSubmitEditing={submit}
      />
      {error ? <Message text={error} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: submitting }}
        disabled={submitting}
        onPress={submit}
        style={[styles.submit, showSubmitting && styles.submitDisabled]}
      >
        <Text style={styles.submitLabel}>Ajouter</Text>
      </Pressable>
    </View>
  );
}
