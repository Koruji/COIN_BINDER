import { ComponentRef, useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import { AuthLayout } from "@/components/AuthLayout";
import { AuthSwitch } from "@/components/AuthSwitch";
import { FormField } from "@/components/FormField";
import { Message } from "@/components/Message";
import { PrimaryButton } from "@/components/PrimaryButton";
import { useAuth } from "@/contexts/AuthContext";
import { actionErrorMessage, AppError, describeError, inputError } from "@/utils/errors";

type LoginScreenProps = {
  onSignUp: () => void;
};

export function LoginScreen({ onSignUp }: LoginScreenProps) {
  const { state, signIn } = useAuth();
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  function changeEmail(value: string) {
    setEmail(value);
    setError(null);
  }

  function changePassword(value: string) {
    setPassword(value);
    setError(null);
  }

  const accountDeleted = state.status === "anonymous" && state.accountDeleted;

  async function submit() {
    if (submitting) return;
    if (email.trim() === "" || password === "") {
      setError(inputError("L’adresse e-mail et le mot de passe sont obligatoires."));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signIn({ email: email.trim(), password });
    } catch (e) {
      setError(describeError(e));
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Connexion">
      {accountDeleted && !error ? (
        <Message variant="success" text="Ton compte a bien été supprimé." />
      ) : null}
      <FormField
        label="Adresse e-mail"
        value={email}
        onChangeText={changeEmail}
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
        editable={!submitting}
      />
      <FormField
        ref={passwordInput}
        label="Mot de passe"
        secret
        value={password}
        onChangeText={changePassword}
        autoCapitalize="none"
        autoComplete="current-password"
        enterKeyHint="go"
        onSubmitEditing={submit}
        editable={!submitting}
      />
      {error ? (
        <Message
          text={actionErrorMessage(error, "Connexion impossible.", "Connexion non confirmée.")}
        />
      ) : null}
      <View style={styles.submit}>
        <PrimaryButton label="Se connecter" onPress={submit} disabled={submitting} />
      </View>
      <AuthSwitch
        question="Pas encore de compte ?"
        actionLabel="Créer un compte"
        onAction={onSignUp}
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  submit: {
    marginTop: 8,
  },
});
