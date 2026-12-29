import Constants from "expo-constants";
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BinderCard } from "@/components/BinderCard";
import { BinderDialog } from "@/components/BinderDialog";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { DeleteAccountForm } from "@/components/DeleteAccountForm";
import { EditUsernameForm } from "@/components/EditUsernameForm";
import { ExportDataLink } from "@/components/ExportDataLink";
import { Message } from "@/components/Message";
import { PrimaryButton } from "@/components/PrimaryButton";
import { SettingsLink } from "@/components/SettingsLink";
import { SettingsRow } from "@/components/SettingsRow";
import { CONTACT } from "@/constants/owner";
import { fonts, Palette, useColors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { scaled, useScale } from "@/hooks/useScale";
import { formatDay } from "@/utils/date";
import { actionErrorMessage, AppError, describeError } from "@/utils/errors";

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      flexGrow: 1,
      alignItems: "center",
      paddingBottom: 24,
    },
    column: {
      flexGrow: 1,
      width: "100%",
      maxWidth: 560,
      gap: s(24),
    },
    title: {
      color: colors.text,
      fontFamily: fonts.titleRegular,
      fontSize: s(17),
      lineHeight: s(24),
    },
    name: {
      fontFamily: fonts.title,
    },
    logout: {
      gap: s(8),
    },
    footer: {
      marginTop: "auto",
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(11),
      lineHeight: s(17),
      textAlign: "center",
    },
  });
}

export default function Settings() {
  const { state, signOut } = useAuth();
  const scale = useScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const [renaming, setRenaming] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  if (state.status !== "authenticated") return null;

  const { username, email, password_changed_at: passwordChangedAt } = state.user;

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
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + scaled(18, scale),
            paddingLeft: insets.left + 14,
            paddingRight: insets.right + 14,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>
          <Text style={styles.title} accessibilityRole="header">
            Besoin de modifier tes données personnelles,{" "}
            <Text style={styles.name}>{username} ?</Text>
          </Text>

          <BinderCard title="Fiche perso" color={colors.text}>
            <SettingsRow
              label="Identifiant"
              value={username}
              actionLabel="Modifier l’identifiant"
              onAction={() => setRenaming(true)}
            />
            <SettingsRow label="Adresse e-mail" value={email} />
            <SettingsRow
              label="Mot de passe"
              value="••••••••••••"
              valueLabel="Masqué"
              note={passwordChangedAt ? `Modifié le ${formatDay(passwordChangedAt)}` : undefined}
              actionLabel="Modifier le mot de passe"
              onAction={() => setChangingPassword(true)}
            />
          </BinderCard>

          <BinderCard title="Mes données" color={colors.coin}>
            <SettingsLink
              title="Comment mes données sont utilisées ?"
              description="Confidentialité et mentions légales"
              href="/privacy"
            />
            <ExportDataLink />
            <SettingsLink
              title="Exercer un droit ou poser une question"
              description={`${CONTACT}, réponse sous un mois`}
              href={`mailto:${CONTACT}`}
            />
          </BinderCard>

          <BinderCard title="Zone sensible" color={colors.danger}>
            <SettingsLink
              title="Supprimer mon compte"
              description="Efface aussi tes catégories et tes dépenses"
              danger
              onPress={() => setDeletingAccount(true)}
            />
          </BinderCard>

          <View style={styles.logout}>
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

          <Text style={styles.footer}>
            © 2026 - COIN BINDER{"\n"}v{Constants.expoConfig?.version}
          </Text>
        </View>
      </ScrollView>

      <BinderDialog
        visible={renaming}
        onClose={() => setRenaming(false)}
        title="Modifier l’identifiant"
        color={colors.text}
      >
        <EditUsernameForm username={username} onSaved={() => setRenaming(false)} />
      </BinderDialog>

      <BinderDialog
        visible={changingPassword}
        onClose={() => setChangingPassword(false)}
        title="Modifier le mot de passe"
        color={colors.text}
      >
        <ChangePasswordForm onSaved={() => setChangingPassword(false)} />
      </BinderDialog>

      <BinderDialog
        visible={deletingAccount}
        onClose={() => setDeletingAccount(false)}
        title="Supprimer mon compte"
        color={colors.danger}
      >
        <DeleteAccountForm />
      </BinderDialog>
    </View>
  );
}
