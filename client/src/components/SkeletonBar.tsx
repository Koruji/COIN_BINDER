import { useEffect } from "react";
import { DimensionValue } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { radii, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";
import { blend } from "@/utils/color";

type SkeletonBarProps = {
  width?: number | "100%";
  height?: number;
  radius?: number;
};

const DURATION = 1100;

export function SkeletonBar({ width = "100%", height = 11, radius = radii.small }: SkeletonBarProps) {
  const scale = useScale();
  const colors = useColors();
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    opacity.set(withRepeat(withTiming(1, { duration: DURATION }), -1, true));
  }, [opacity]);

  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const barWidth: DimensionValue = typeof width === "number" ? scaled(width, scale) : width;

  return (
    <Animated.View
      style={[
        {
          width: barWidth,
          height: scaled(height, scale),
          borderRadius: scaled(radius, scale),
          backgroundColor: blend(colors.secondaryText, colors.card, 0.24),
        },
        pulse,
      ]}
    />
  );
}
