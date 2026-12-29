import { Link, useRouter } from "expo-router";
import { ReactNode, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BinderCard } from "@/components/BinderCard";
import { InfoRow } from "@/components/InfoRow";
import { CONTACT, OWNER } from "@/constants/owner";
import { fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

const UPDATED_AT = "29 décembre 2026";

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      alignItems: "center",
      paddingHorizontal: 14,
    },
    column: {
      width: "100%",
      maxWidth: 560,
      gap: s(20),
    },
    back: {
      alignSelf: "flex-start",
      paddingVertical: s(4),
    },
    backLabel: {
      color: colors.text,
      fontFamily: fonts.title,
      fontSize: s(14),
    },
    title: {
      color: colors.text,
      fontFamily: fonts.title,
      fontSize: s(22),
    },
    date: {
      marginTop: s(2),
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    body: {
      gap: s(10),
      paddingHorizontal: s(4),
      paddingBottom: s(4),
    },
    text: {
      color: colors.text,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
      lineHeight: s(18),
    },
    link: {
      fontFamily: fonts.monoSemiBold,
      textDecorationLine: "underline",
    },
  });
}

export default function Privacy() {
  const router = useRouter();
  const scale = useScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  function card(title: string, color: string, children: ReactNode) {
    return (
      <BinderCard title={title} color={color}>
        <View style={styles.body}>{children}</View>
      </BinderCard>
    );
  }

  const contact = (
    <Link href={`mailto:${CONTACT}`} style={styles.link}>
      {CONTACT}
    </Link>
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + scaled(14, scale),
          paddingBottom: insets.bottom + scaled(24, scale),
        },
      ]}
    >
      <View style={styles.column}>
        <Pressable accessibilityRole="button" onPress={goBack} hitSlop={8} style={styles.back}>
          <Text style={styles.backLabel}>← Retour</Text>
        </Pressable>
        <View>
          <Text style={styles.title} accessibilityRole="header">
            Confidentialité
          </Text>
          <Text style={styles.date}>Mise à jour le {UPDATED_AT}</Text>
        </View>

        {card(
          "En bref",
          colors.text,
          <>
            <Text style={styles.text}>
              Tes données servent seulement à faire marcher ton compte et à le protéger. Aucune
              publicité, aucune mesure d’audience, aucune revente.
            </Text>
            <Text style={styles.text}>
              Responsable : {OWNER}
              {"\n"}Contact : {contact}
            </Text>
          </>,
        )}

        {card(
          "Données gardées",
          colors.categories,
          <>
            <InfoRow
              label="Compte"
              value="Adresse e-mail, identifiant, mot de passe haché et date de son dernier changement"
            />
            <InfoRow label="Budget" value="Catégories et dépenses" />
            <InfoRow label="Connexion" value="Sessions ouvertes" />
            <InfoRow label="Sécurité" value="Adresse IP" />
            <Text style={styles.text}>
              L’adresse e-mail, l’identifiant et le mot de passe sont obligatoires : sans eux, le
              compte ne peut pas être créé. Tu choisis ce que tu saisis dans ton budget.
            </Text>
          </>,
        )}

        {card(
          "Utilisation",
          colors.income,
          <>
            <InfoRow
              label="Compte, budget et connexion"
              value="Fournir le service que tu demandes. Base légale : le contrat."
            />
            <InfoRow
              label="Adresse IP"
              value="Bloquer les essais de mots de passe et les inscriptions en masse, et faire fonctionner le serveur. Base légale : l’intérêt légitime, pour la sécurité."
            />
          </>,
        )}

        {card(
          "Durées",
          colors.categories,
          <>
            <InfoRow label="Compte et budget" value="Jusqu’à la suppression du compte" />
            <InfoRow label="Session" value="7 jours, ou jusqu’à la déconnexion" />
            <InfoRow label="Adresse IP" value="Environ 1 heure pour compter les essais" />
            <InfoRow
              label="Journaux de l’hébergeur"
              value="Jusqu’à 90 jours, adresse IP comprise"
            />
            <InfoRow
              label="Sauvegardes"
              value="30 jours : des données supprimées peuvent y rester pendant ce délai"
            />
          </>,
        )}

        {card(
          "Hébergement et cookie",
          colors.income,
          <>
            <Text style={styles.text}>
              Seuls {OWNER}, qui gère l’application, et Railway, qui l’héberge, peuvent accéder aux
              données.
            </Text>
            <Text style={styles.text}>
              Elles sont gardées à Amsterdam. Railway est une entreprise américaine : un transfert
              vers les États-Unis est possible. Il est encadré par le Data Privacy Framework et,
              sinon, par les clauses contractuelles types de la Commission européenne.{" "}
              <Link href="https://railway.com/legal/dpa" target="_blank" style={styles.link}>
                Voir les garanties
              </Link>
            </Text>
            <Text style={styles.text}>
              Un seul cookie, « session », te garde connecté. Il est nécessaire à la connexion, donc
              il ne demande pas ton accord. Il n’y a aucun cookie publicitaire ou de mesure
              d’audience.
            </Text>
          </>,
        )}

        {card(
          "Tes droits",
          colors.mandatory,
          <>
            <Text style={styles.text}>
              Tu peux demander à consulter, corriger, récupérer ou supprimer tes données, et à
              limiter leur usage. Tu peux aussi t’opposer à l’usage de ton adresse IP.
            </Text>
            <Text style={styles.text}>
              Une fois connecté, tu peux télécharger toi-même ton profil, tes catégories et tes
              dépenses : Paramètres, puis « Télécharger mes données ». Le fichier est au format
              JSON.
            </Text>
            <Text style={styles.text}>
              Tu peux aussi supprimer ton compte : Paramètres, puis « Supprimer mon compte ». Ton
              compte, tes catégories et tes dépenses sont effacés tout de suite. Une copie peut
              rester 30 jours au plus dans les sauvegardes.
            </Text>
            <Text style={styles.text}>
              Pour toute autre demande, écris à {contact}. La réponse arrive sous un mois.
            </Text>
            <Text style={styles.text}>
              Si elle ne te convient pas, tu peux adresser une réclamation à la{" "}
              <Link href="https://www.cnil.fr/fr/plaintes" target="_blank" style={styles.link}>
                CNIL
              </Link>
              .
            </Text>
          </>,
        )}

        {card(
          "Mentions légales",
          colors.text,
          <>
            <InfoRow label="Éditeur" value={`${OWNER}\n${CONTACT}`} />
            <InfoRow
              label="Hébergeur"
              value={
                "Railway Corporation\n548 Market St PMB 68956\nSan Francisco, California 94104\nÉtats-Unis\nrailway.com"
              }
            />
          </>,
        )}
      </View>
    </ScrollView>
  );
}
