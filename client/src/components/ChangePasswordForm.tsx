import { ComponentRef, useRef, useState } from "react";
import { TextInput, View } from "react-native";

import { ApiError } from "@/api/errors";
import { Checkbox } from "@/components/Checkbox";
import { FormField } from "@/components/FormField";
import { Message } from "@/components/Message";
import { PasswordGauge } from "@/components/PasswordGauge";
import { PrimaryButton } from "@/components/PrimaryButton";
import { Reveal } from "@/components/Reveal";
import { useAuth } from "@/contexts/AuthContext";
import { scaled, useScale } from "@/hooks/useScale";
import { describeError, errorMessage } from "@/utils/errors";
import { isLongEnough, validateNewPassword } from "@/utils/password";

type Field = "current" | "password" | "confirmation";

type FormError = {
  text: string;
  field?: Field;
};

type ChangePasswordFormProps = {
  onSaved: () => void;
};

const UNCONFIRMED =
  "Modification non confirmée : le serveur met trop de temps à répondre. Réessaie. Si ton mot de passe actuel est refusé, c’est que le nouveau est déjà en place.";

export function ChangePasswordForm({ onSaved }: ChangePasswordFormProps) {
  const { changePassword } = useAuth();
  const scale = useScale();
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmationInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [logoutOthers, setLogoutOthers] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormError | null>(null);

  const confirming = isLongEnough(password);

  function changeCurrent(value: string) {
    setCurrent(value);
    setError(null);
  }

  function changeNewPassword(value: string) {
    setPassword(value);
    setError(null);
    if (!isLongEnough(value)) setConfirmation("");
  }

  function changeConfirmation(value: string) {
    setConfirmation(value);
    setError(null);
  }

  function validate(): FormError | null {
    if (current === "") {
      return { field: "current", text: "Le mot de passe actuel est obligatoire." };
    }
    const invalid = validateNewPassword(password, current);
    if (invalid) return { field: "password", text: invalid };
    if (confirmation !== password) {
      return { field: "confirmation", text: "Les nouveaux mots de passe ne correspondent pas." };
    }
    return null;
  }

  async function submit() {
    if (submitting) return;
    const invalid = validate();
    setError(invalid);
    if (invalid) return;
    setSubmitting(true);
    try {
      await changePassword({
        current_password: current,
        new_password: password,
        logout_others: logoutOthers,
      });
      onSaved();
    } catch (e) {
      const described = describeError(e);
      setError({
        text: described.kind === "timeout" ? UNCONFIRMED : errorMessage(described),
        field: e instanceof ApiError && e.status === 400 ? "current" : undefined,
      });
      setSubmitting(false);
    }
  }

  return (
    <View style={{ gap: scaled(12, scale) }}>
      <FormField
        label="Mot de passe actuel"
        titled
        secret
        invalid={error?.field === "current"}
        value={current}
        onChangeText={changeCurrent}
        autoFocus
        autoCapitalize="none"
        autoComplete="current-password"
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
        editable={!submitting}
      />
      <View>
        <FormField
          ref={passwordInput}
          label="Nouveau mot de passe"
          titled
          secret
          invalid={error?.field === "password"}
          value={password}
          onChangeText={changeNewPassword}
          autoCapitalize="none"
          autoComplete="new-password"
          enterKeyHint="next"
          submitBehavior="submit"
          onSubmitEditing={confirming ? () => confirmationInput.current?.focus() : submit}
          editable={!submitting}
        />
        <PasswordGauge password={password} />
        <Reveal open={confirming}>
          <View style={{ paddingTop: scaled(12, scale), paddingBottom: 1 }}>
            <FormField
              ref={confirmationInput}
              label="Confirmer le nouveau mot de passe"
              titled
              secret
              invalid={error?.field === "confirmation"}
              value={confirmation}
              onChangeText={changeConfirmation}
              autoCapitalize="none"
              autoComplete="new-password"
              enterKeyHint="go"
              onSubmitEditing={submit}
              editable={!submitting}
            />
          </View>
        </Reveal>
      </View>
      <Checkbox
        label="Déconnecter mes autres appareils"
        description="Conseillé si quelqu’un a pu voir ton mot de passe."
        checked={logoutOthers}
        onChange={setLogoutOthers}
        disabled={submitting}
      />
      {error ? <Message text={error.text} /> : null}
      <PrimaryButton label="Mettre à jour" onPress={submit} disabled={submitting} />
    </View>
  );
}
