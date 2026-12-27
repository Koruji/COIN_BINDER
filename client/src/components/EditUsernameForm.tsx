import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { FormField } from "@/components/FormField";
import { Message } from "@/components/Message";
import { PrimaryButton } from "@/components/PrimaryButton";
import { useAuth } from "@/contexts/AuthContext";
import { scaled, useScale } from "@/hooks/useScale";
import { describeError, errorMessage } from "@/utils/errors";
import { validateUsername } from "@/utils/username";

type EditUsernameFormProps = {
  username: string;
  onSaved: () => void;
};

export function EditUsernameForm({ username, onSaved }: EditUsernameFormProps) {
  const { rename } = useAuth();
  const scale = useScale();
  const [value, setValue] = useState(username);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function change(text: string) {
    setValue(text);
    setError(null);
  }

  async function submit() {
    if (submitting) return;
    const invalid = validateUsername(value);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (value.trim() === username) {
      onSaved();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await rename(value.trim());
      onSaved();
    } catch (e) {
      setError(errorMessage(describeError(e)));
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.form, { gap: scaled(12, scale) }]}>
      <FormField
        label="Identifiant"
        titled
        value={value}
        onChangeText={change}
        autoFocus
        autoCorrect={false}
        autoComplete="nickname"
        enterKeyHint="done"
        onSubmitEditing={submit}
        editable={!submitting}
      />
      {error ? <Message text={error} /> : null}
      <PrimaryButton label="Enregistrer" onPress={submit} disabled={submitting} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    flexGrow: 1,
    justifyContent: "center",
  },
});
