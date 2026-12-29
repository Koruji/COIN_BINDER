import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/errors";
import { FormField } from "@/components/FormField";
import { Message } from "@/components/Message";
import { PrimaryButton } from "@/components/PrimaryButton";
import { fonts, Palette, useColors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useDataExport } from "@/hooks/useDataExport";
import { scaled, useScale } from "@/hooks/useScale";
import { describeError, errorMessage } from "@/utils/errors";

type FormError = {
  text: string;
  invalid: boolean;
};

const UNCONFIRMED =
  "Suppression non confirmée : le serveur met trop de temps à répondre. Réessaie. Si ton compte est déjà supprimé, tu reviendras à la connexion.";

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    form: {
      gap: s(12),
    },
    text: {
      color: colors.text,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
      lineHeight: s(18),
    },
    link: {
      color: colors.categories,
      fontFamily: fonts.monoSemiBold,
    },
    note: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
      lineHeight: s(17),
    },
  });
}

export function DeleteAccountForm() {
  const { removeAccount } = useAuth();
  const { exporting, error: exportError, exportData } = useDataExport();
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormError | null>(null);

  function changePassword(value: string) {
    setPassword(value);
    setError(null);
  }

  async function submit() {
    if (submitting) return;
    if (password === "") {
      setError({ text: "Le mot de passe est obligatoire.", invalid: true });
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await removeAccount(password);
    } catch (e) {
      const described = describeError(e);
      setError({
        text: described.kind === "timeout" ? UNCONFIRMED : errorMessage(described),
        invalid: e instanceof ApiError && e.status === 400,
      });
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.form}>
      <Text style={styles.text}>
        C’est définitif : ton compte, tes catégories et tes dépenses seront effacés tout de suite.
      </Text>
      {exporting ? (
        <Text style={styles.text}>Préparation du fichier…</Text>
      ) : (
        <Text style={styles.text}>
          Pense à{" "}
          <Text style={styles.link} accessibilityRole="button" onPress={exportData}>
            télécharger tes données
          </Text>{" "}
          avant.
        </Text>
      )}
      {exportError ? <Message text={exportError} /> : null}
      <Text style={styles.note}>
        Une copie peut rester 30 jours au plus dans les sauvegardes.
      </Text>
      <FormField
        label="Mot de passe"
        titled
        secret
        invalid={error?.invalid}
        value={password}
        onChangeText={changePassword}
        autoCapitalize="none"
        autoComplete="current-password"
        enterKeyHint="done"
        editable={!submitting}
      />
      {error ? <Message text={error.text} /> : null}
      <PrimaryButton
        label="Supprimer définitivement"
        onPress={submit}
        disabled={submitting}
        danger
      />
    </View>
  );
}
