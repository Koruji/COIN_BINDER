import { Image } from "expo-image";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DEFAULT_SCHEME, fonts, Palette, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

const binder =
  DEFAULT_SCHEME === "dark"
    ? require("../../assets/images/binder_loader_dark.gif")
    : require("../../assets/images/binder_loader_light.gif");

const logo =
  DEFAULT_SCHEME === "dark"
    ? require("../../assets/images/logo_dark.svg")
    : require("../../assets/images/logo_light.svg");

function createStyles(scale: number, colors: Palette, top: number) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    screen: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: s(24),
      backgroundColor: colors.background,
    },
    logo: {
      position: "absolute",
      top,
      width: s(91),
      height: s(33),
    },
    binder: {
      width: s(310),
      height: s(207),
    },
    animation: {
      ...StyleSheet.absoluteFill,
    },
    face: {
      position: "absolute",
      top: s(89),
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: "center",
      justifyContent: "center",
    },
    heading: {
      color: colors.background,
      fontFamily: fonts.title,
      fontSize: s(20),
      textAlign: "center",
    },
    message: {
      marginTop: s(16),
      color: colors.text,
      fontFamily: fonts.titleRegular,
      fontSize: s(15),
      lineHeight: s(22),
      textAlign: "center",
    },
  });
}

export function PlaceholderScreen() {
  const colors = useColors();
  const scale = useScale();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(scale, colors, insets.top + scaled(12, scale)),
    [scale, colors, insets.top],
  );

  return (
    <View style={styles.screen}>
      <Image
        source={logo}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="Coin Binder"
      />
      <View style={styles.binder}>
        <Image source={binder} style={styles.animation} contentFit="contain" />
        <View style={styles.face}>
          <Text style={styles.heading}>Page en maintenance ...</Text>
        </View>
      </View>
      <Text style={styles.message}>
        De nouveaux classeurs{"\n"}seront bientôt à votre portée !
      </Text>
    </View>
  );
}
