import { Image } from "expo-image";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { BinderCard } from "@/components/BinderCard";
import { DEFAULT_SCHEME, fonts, Palette, radii, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";
import { AppError, retryLabel } from "@/utils/errors";

type DataUnavailableProps = {
  error: AppError;
  onRetry: () => void;
};

const noElement =
  DEFAULT_SCHEME === "dark"
    ? require("../../assets/images/no_element_dark.svg")
    : require("../../assets/images/no_element_light.svg");

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    content: {
      alignItems: "center",
      gap: s(14),
      paddingHorizontal: s(8),
      paddingTop: s(14),
      paddingBottom: s(10),
    },
    icon: {
      width: s(64),
      height: s(45),
    },
    text: {
      color: colors.text,
      fontFamily: fonts.title,
      fontSize: s(15),
      textAlign: "center",
    },
    advice: {
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
      textAlign: "center",
    },
    button: {
      minWidth: s(140),
      height: s(40),
      paddingHorizontal: s(16),
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.categories,
      borderRadius: s(radii.small),
    },
    buttonLabel: {
      color: colors.onColor,
      fontFamily: fonts.monoBold,
      fontSize: s(12),
    },
  });
}

export function DataUnavailable({ error, onRetry }: DataUnavailableProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);

  return (
    <BinderCard title="Données indisponibles" color={colors.danger}>
      <View style={styles.content}>
        <Image source={noElement} style={styles.icon} contentFit="contain" />
        <Text style={styles.text} accessibilityRole="alert">
          {error.text}
        </Text>
        {error.advice ? <Text style={styles.advice}>{error.advice}</Text> : null}
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
          <Text style={styles.buttonLabel}>{retryLabel(error, "Réessayer")}</Text>
        </Pressable>
      </View>
    </BinderCard>
  );
}
