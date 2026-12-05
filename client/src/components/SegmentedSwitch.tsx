import { useEffect, useMemo, useState } from "react";
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  accessibilityLabel?: string;
  color?: string;
};

type SegmentedSwitchProps<T extends string> = {
  options: [SegmentedOption<T>, SegmentedOption<T>];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  disabled?: boolean;
  color?: string;
};

const DURATION = 200;
const PADDING = 3;

function createStyles(scale: number, color: string, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    track: {
      flexDirection: "row",
      padding: PADDING,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: s(radii.small),
    },
    thumb: {
      position: "absolute",
      top: PADDING,
      bottom: PADDING,
      left: PADDING,
      backgroundColor: color,
      borderRadius: s(radii.small - 2),
    },
    option: {
      flex: 1,
      minHeight: s(32),
      paddingHorizontal: s(6),
      alignItems: "center",
      justifyContent: "center",
    },
    label: {
      color: colors.secondaryText,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    labelSelected: {
      color: colors.onColor,
    },
    disabled: {
      opacity: 0.5,
    },
  });
}

export function SegmentedSwitch<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  disabled = false,
  color,
}: SegmentedSwitchProps<T>) {
  const scale = useScale();
  const colors = useColors();
  const switchColor = color ?? colors.categories;
  const styles = useMemo(
    () => createStyles(scale, switchColor, colors),
    [scale, switchColor, colors],
  );
  const [innerWidth, setInnerWidth] = useState(0);
  const index = options[1].value === value ? 1 : 0;
  const position = useSharedValue(index);

  useEffect(() => {
    position.set(withTiming(index, { duration: DURATION, easing: Easing.out(Easing.cubic) }));
  }, [index, position]);

  const thumbWidth = innerWidth / 2;
  const firstColor = options[0].color ?? switchColor;
  const secondColor = options[1].color ?? switchColor;
  const thumbStyle = useAnimatedStyle(() => ({
    width: thumbWidth,
    transform: [{ translateX: position.value * thumbWidth }],
    backgroundColor: interpolateColor(position.value, [0, 1], [firstColor, secondColor]),
  }));

  function measure(event: LayoutChangeEvent) {
    setInnerWidth(event.nativeEvent.layout.width - PADDING * 2 - 2);
  }

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={measure}
      style={[styles.track, disabled && styles.disabled]}
    >
      {innerWidth > 0 ? <Animated.View pointerEvents="none" style={[styles.thumb, thumbStyle]} /> : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={[
              styles.option,
              innerWidth === 0 && selected && { backgroundColor: option.color ?? switchColor, borderRadius: scaled(radii.small - 2, scale) },
            ]}
          >
            <Text
              style={[styles.label, selected && styles.labelSelected]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
