import { Image } from "expo-image";

import { scaled, useScale } from "@/hooks/useScale";

type CoinLoaderProps = {
  size?: number;
};

const coin = require("../../assets/images/coin-loader.gif");

export function CoinLoader({ size = 34 }: CoinLoaderProps) {
  const scale = useScale();
  const side = scaled(size, scale);

  return (
    <Image
      source={coin}
      style={{ width: side, height: side }}
      contentFit="contain"
      accessibilityLabel="Chargement"
    />
  );
}
