import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Message } from "@/components/Message";
import { PlaceholderScreen } from "@/components/PlaceholderScreen";
import { PrimaryButton } from "@/components/PrimaryButton";
import { PrivacyLink } from "@/components/PrivacyLink";
import { useColors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { actionErrorMessage, AppError, describeError } from "@/utils/errors";

export default function Settings() {
  const { signOut } = useAuth();
  const colors = useColors();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  async function logOut() {
    setSubmitting(true);
    setError(null);
    try {
      await signOut();
    } catch (e) {
      setError(describeError(e));
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <PlaceholderScreen />
      <View style={styles.actions}>
        <PrivacyLink />
        {error ? (
          <Message
            text={actionErrorMessage(
              error,
              "Déconnexion impossible.",
              "Déconnexion non confirmée.",
            )}
          />
        ) : null}
        <PrimaryButton label="Se déconnecter" onPress={logOut} disabled={submitting} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  actions: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    gap: 8,
    padding: 24,
  },
});
