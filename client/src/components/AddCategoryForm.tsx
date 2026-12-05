import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { createCategory } from "@/api/categories";
import { Message } from "@/components/Message";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { icons } from "@/constants/icons";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { scaled, useScale } from "@/hooks/useScale";
import { validateCategoryLabel } from "@/utils/categories";
import { oneMonthShade } from "@/utils/color";
import { AppError, describeError, errorDetail } from "@/utils/errors";
import { formatMonthShort } from "@/utils/period";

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
  month?: string;
};

type Frequency = "recurring" | "one-month";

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
    row: {
      flexDirection: "row",
      gap: s(8),
    },
    input: {
      flex: 1,
      minWidth: 0,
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
      width: s(40),
      height: s(40),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: color,
      borderRadius: s(radii.small),
    },
    submitDisabled: {
      opacity: 0.5,
    },
    submitIcon: {
      width: s(20),
      height: s(20),
    },
  });
}

export function AddCategoryForm({
  onCreated,
  onPendingChange,
  onFailureChange,
  reservedLabel,
  color,
  month,
}: AddCategoryFormProps) {
  const scale = useScale();
  const colors = useColors();
  const formColor = color ?? colors.categories;
  const styles = useMemo(
    () => createStyles(scale, formColor, colors),
    [scale, formColor, colors],
  );
  const [label, setLabel] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("recurring");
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
      await createCategory({
        label: label.trim(),
        ...(month && frequency === "one-month" ? { month } : {}),
      });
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
      <View style={styles.row}>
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajouter la catégorie"
          accessibilityState={{ disabled: submitting }}
          disabled={submitting}
          onPress={submit}
          style={[styles.submit, showSubmitting && styles.submitDisabled]}
        >
          <Image source={icons.add} tintColor={colors.onColor} style={styles.submitIcon} />
        </Pressable>
      </View>
      {error ? <Message text={error} /> : null}
      {month ? (
        <SegmentedSwitch
          accessibilityLabel="Fréquence de la catégorie"
          color={formColor}
          disabled={submitting}
          value={frequency}
          onChange={setFrequency}
          options={[
            { value: "recurring", label: "Récurrente" },
            {
              value: "one-month",
              label: `Ponctuelle · ${formatMonthShort(month).toLowerCase()}`,
              accessibilityLabel: "Ponctuelle",
              color: oneMonthShade(formColor, colors.card),
            },
          ]}
        />
      ) : null}
    </View>
  );
}
