import { Image } from "expo-image";
import { ReactNode, useMemo } from "react";
import { KeyboardAvoidingView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BinderCard } from "@/components/BinderCard";
import { KeyboardScrollView } from "@/components/KeyboardScrollView";
import { PrivacyLink } from "@/components/PrivacyLink";
import { DEFAULT_SCHEME, fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type AuthLayoutProps = {
  title: string;
  notice?: string;
  children: ReactNode;
};

const coins = require("../../assets/images/login_coins.svg");

const wordmark =
  DEFAULT_SCHEME === "dark"
    ? require("../../assets/images/wordmark_light.svg")
    : require("../../assets/images/wordmark_dark.svg");

function createStyles(scale: number, colors: Palette, top: number) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      flexGrow: 1,
      alignItems: "center",
      paddingTop: top + s(24),
      paddingBottom: s(24),
      paddingHorizontal: s(24),
    },
    coins: {
      width: s(105),
      height: s(282),
      marginBottom: s(-20),
    },
    card: {
      maxWidth: 420,
    },
    wordmark: {
      width: s(96),
      height: s(29),
    },
    body: {
      gap: s(8),
      paddingHorizontal: s(4),
      paddingTop: s(4),
      paddingBottom: s(6),
    },
    title: {
      marginBottom: s(8),
      color: colors.text,
      fontFamily: fonts.title,
      fontSize: s(22),
    },
    footer: {
      width: "100%",
      maxWidth: 420,
      gap: s(4),
      marginTop: s(16),
    },
    notice: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
      lineHeight: s(18),
      textAlign: "center",
    },
  });
}

export function AuthLayout({ title, notice, children }: AuthLayoutProps) {
  const scale = useScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(scale, colors, insets.top),
    [scale, colors, insets.top],
  );

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <KeyboardScrollView contentStyle={styles.content} toEnd>
        <Image source={coins} style={styles.coins} contentFit="contain" />
        <BinderCard
          title="Coin Binder"
          color={colors.text}
          style={styles.card}
          header={
            <Image
              source={wordmark}
              style={styles.wordmark}
              contentFit="contain"
              accessibilityLabel="Coin Binder"
            />
          }
        >
          <View style={styles.body}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {children}
          </View>
        </BinderCard>
        <View style={styles.footer}>
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          <PrivacyLink />
        </View>
      </KeyboardScrollView>
    </KeyboardAvoidingView>
  );
}
