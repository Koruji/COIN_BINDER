import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DEFAULT_SCHEME, fonts, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type PlaceholderScreenProps = {
  title: string;
};

const binder =
  DEFAULT_SCHEME === "dark"
    ? require("../../assets/images/binder_loader_dark.gif")
    : require("../../assets/images/binder_loader_light.gif");

export function PlaceholderScreen({ title }: PlaceholderScreenProps) {
  const colors = useColors();
  const scale = useScale();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text, top: insets.top + 24 }]}>{title}</Text>
      <Image
        source={binder}
        style={{ width: scaled(240, scale), height: scaled(140, scale) }}
        contentFit="contain"
      />
      <Text style={[styles.heading, { color: colors.text }]}>Page en maintenance...</Text>
      <Text style={[styles.message, { color: colors.secondaryText }]}>
        De nouveaux classeurs seront bientôt à votre portée.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  title: {
    position: "absolute",
    fontFamily: fonts.title,
    fontSize: 20,
  },
  heading: {
    marginTop: 24,
    fontFamily: fonts.title,
    fontSize: 20,
    textAlign: "center",
  },
  message: {
    marginTop: 10,
    fontFamily: fonts.monoRegular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
  },
});
