import { ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { AuthLayout } from "@/components/AuthLayout";
import { AuthSwitch } from "@/components/AuthSwitch";
import { FormField } from "@/components/FormField";
import { Message } from "@/components/Message";
import { PrimaryButton } from "@/components/PrimaryButton";
import { Reveal } from "@/components/Reveal";
import { OWNER } from "@/constants/owner";
import { fonts, Palette, useColors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { scaled, useScale } from "@/hooks/useScale";
import { actionErrorMessage, AppError, describeError, inputError } from "@/utils/errors";

type SignUpScreenProps = {
  onLogIn: () => void;
};

const USERNAME_MAX_LENGTH = 30;
const PASSWORD_MIN_LENGTH = 12;
const TYPING_PAUSE = 600;
const NOTICE = `${OWNER} utilise ces données pour faire marcher ton compte et le protéger. Tu peux demander à les consulter, les corriger ou les supprimer.`;

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    hint: {
      paddingTop: s(6),
      paddingHorizontal: s(2),
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    confirmation: {
      paddingTop: s(6),
    },
    submit: {
      marginTop: s(8),
    },
  });
}

export function SignUpScreen({ onLogIn }: SignUpScreenProps) {
  const { signUp } = useAuth();
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmationInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [focusConfirmation, setFocusConfirmation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  const longEnough = isLongEnough(password);

  useEffect(() => {
    if (confirming || !isLongEnough(password)) return;
    const timer = setTimeout(() => setConfirming(true), TYPING_PAUSE);
    return () => clearTimeout(timer);
  }, [confirming, password]);

  function changeEmail(value: string) {
    setEmail(value);
    setError(null);
  }

  function changeUsername(value: string) {
    setUsername(value);
    setError(null);
  }

  function changePassword(value: string) {
    setPassword(value);
    setError(null);
    if (!isLongEnough(value)) {
      setConfirming(false);
      setFocusConfirmation(false);
      setConfirmation("");
    }
  }

  function changeConfirmation(value: string) {
    setConfirmation(value);
    setError(null);
  }

  function askConfirmation() {
    setFocusConfirmation(true);
    setConfirming(true);
    confirmationInput.current?.focus();
  }

  async function submit() {
    if (submitting) return;
    if (email.trim() === "" || username.trim() === "" || password === "") {
      setError(
        inputError("L’identifiant, l’adresse e-mail et le mot de passe sont obligatoires."),
      );
      return;
    }
    if (Array.from(username.trim()).length > USERNAME_MAX_LENGTH) {
      setError(inputError(`L’identifiant ne doit pas dépasser ${USERNAME_MAX_LENGTH} caractères.`));
      return;
    }
    if (!longEnough) {
      setError(
        inputError(`Le mot de passe doit faire au moins ${PASSWORD_MIN_LENGTH} caractères.`),
      );
      return;
    }
    if (!confirming) {
      askConfirmation();
      return;
    }
    if (confirmation !== password) {
      setError(inputError("Les mots de passe ne correspondent pas."));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signUp({ email: email.trim(), username: username.trim(), password });
    } catch (e) {
      setError(describeError(e));
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Créer un compte" notice={NOTICE}>
      <FormField
        label="Identifiant"
        value={username}
        onChangeText={changeUsername}
        autoCorrect={false}
        autoComplete="nickname"
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailInput.current?.focus()}
        editable={!submitting}
      />
      <FormField
        ref={emailInput}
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
      <View>
        <FormField
          ref={passwordInput}
          label="Mot de passe"
          secret
          value={password}
          onChangeText={changePassword}
          autoCapitalize="none"
          autoComplete="new-password"
          enterKeyHint="next"
          submitBehavior="submit"
          onSubmitEditing={longEnough ? askConfirmation : submit}
          editable={!submitting}
        />
        <Reveal open={password !== "" && !longEnough}>
          <Text style={styles.hint}>{PASSWORD_MIN_LENGTH} caractères minimum</Text>
        </Reveal>
        <Reveal open={confirming}>
          <View style={styles.confirmation}>
            <FormField
              ref={confirmationInput}
              label="Confirmer le mot de passe"
              titled
              secret
              value={confirmation}
              onChangeText={changeConfirmation}
              autoFocus={focusConfirmation}
              autoCapitalize="none"
              autoComplete="new-password"
              enterKeyHint="go"
              onSubmitEditing={submit}
              editable={!submitting}
            />
          </View>
        </Reveal>
      </View>
      {error ? (
        <Message
          text={actionErrorMessage(error, "Inscription impossible.", "Inscription non confirmée.")}
        />
      ) : null}
      <View style={styles.submit}>
        <PrimaryButton label="Créer mon compte" onPress={submit} disabled={submitting} />
      </View>
      <AuthSwitch question="Déjà un compte ?" actionLabel="Se connecter" onAction={onLogIn} />
    </AuthLayout>
  );
}

function isLongEnough(password: string) {
  return Array.from(password).length >= PASSWORD_MIN_LENGTH;
}
