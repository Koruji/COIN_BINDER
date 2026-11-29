import { Image } from "expo-image";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";

import { DEFAULT_SCHEME, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

const logo =
  DEFAULT_SCHEME === "dark"
    ? require("../../assets/images/logo_dark.svg")
    : require("../../assets/images/logo_light.svg");

export function LaunchScreen() {
  const colors = useColors();
  const scale = useScale();

  useEffect(() => {
    SplashScreen.hide();
  }, []);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Image
        source={logo}
        style={{ width: scaled(210, scale), height: scaled(76, scale) }}
        contentFit="contain"
        accessibilityLabel="Coin Binder"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
