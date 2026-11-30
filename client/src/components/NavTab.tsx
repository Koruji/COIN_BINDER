import { Image, ImageSource } from "expo-image";
import { TabTriggerSlotProps } from "expo-router/ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { fonts, radii, useColors } from "@/constants/theme";

type NavTabProps = Omit<TabTriggerSlotProps, "ref"> & {
  label: string;
  icon: ImageSource;
  side: boolean;
};

const DURATION = 280;
const IDLE_SIZE = 44;
const ACTIVE_SIZE = 54;
const SIDE_IDLE_WIDTH = 60;
const SIDE_ACTIVE_WIDTH = 74;
const SIDE_TAB_HEIGHT = 84;
const ICON_SIZE = 24;
const SIDE_ICON_SIZE = 32;
const HINT_GAP = 8;
const HINT_MAX_WIDTH = 220;

export function NavTab({ label, icon, side, isFocused = false, style, ...props }: NavTabProps) {
  const colors = useColors();
  const progress = useSharedValue(isFocused ? 1 : 0);
  const [hinted, setHinted] = useState(false);

  useEffect(() => {
    progress.set(
      withTiming(isFocused ? 1 : 0, {
        duration: DURATION,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
      }),
    );
  }, [isFocused, progress]);

  const tabStyle = useAnimatedStyle(() => {
    const idle = side ? SIDE_IDLE_WIDTH : IDLE_SIZE;
    const active = side ? SIDE_ACTIVE_WIDTH : ACTIVE_SIZE;
    const size = idle + (active - idle) * progress.value;
    const backgroundColor = interpolateColor(progress.value, [0, 1], [colors.tab, colors.text]);
    return {
      width: side ? size : "100%",
      height: side ? SIDE_TAB_HEIGHT : size,
      backgroundColor,
    };
  });

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      aria-selected={isFocused}
      onHoverIn={() => setHinted(true)}
      onHoverOut={() => setHinted(false)}
      onFocus={() => setHinted(true)}
      onBlur={() => setHinted(false)}
      style={side ? styles.sideTarget : styles.bottomTarget}
    >
      <Animated.View style={[styles.tab, side ? styles.sideTab : styles.bottomTab, tabStyle]}>
        <Image
          source={icon}
          tintColor={isFocused ? colors.tabActiveIcon : colors.tabIcon}
          style={side ? styles.sideIcon : styles.icon}
          contentFit="contain"
        />
      </Animated.View>
      {side && hinted ? (
        <View style={styles.hintAnchor}>
          <View style={[styles.hint, { backgroundColor: colors.text }]}>
            <Text style={[styles.hintText, { color: colors.background }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bottomTarget: {
    flex: 1,
  },
  sideTarget: {
    height: SIDE_TAB_HEIGHT,
    alignItems: "flex-end",
  },
  tab: {
    alignItems: "center",
    justifyContent: "center",
    borderTopLeftRadius: radii.large - 2,
  },
  bottomTab: {
    borderTopRightRadius: radii.large - 2,
  },
  sideTab: {
    borderBottomLeftRadius: radii.large - 2,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  sideIcon: {
    width: SIDE_ICON_SIZE,
    height: SIDE_ICON_SIZE,
  },
  hintAnchor: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: "100%",
    width: HINT_MAX_WIDTH,
    marginRight: HINT_GAP,
    alignItems: "flex-end",
    justifyContent: "center",
    pointerEvents: "none",
  },
  hint: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.small,
  },
  hintText: {
    fontFamily: fonts.monoSemiBold,
    fontSize: 12,
  },
});
