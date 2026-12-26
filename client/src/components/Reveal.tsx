import { ReactNode, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

type RevealProps = {
  open: boolean;
  children: ReactNode;
};

const DURATION = 280;

export function Reveal({ open, children }: RevealProps) {
  const [mounted, setMounted] = useState(open);
  const [height, setHeight] = useState(0);
  const progress = useSharedValue(0);

  if (open && !mounted) {
    setMounted(true);
  }

  useEffect(() => {
    progress.set(
      withTiming(open ? 1 : 0, { duration: DURATION, easing: Easing.out(Easing.cubic) }),
    );
    if (open) return;
    const timer = setTimeout(() => setMounted(false), DURATION);
    return () => clearTimeout(timer);
  }, [open, progress]);

  const drawerStyle = useAnimatedStyle(() => ({
    height: height * progress.get(),
    opacity: progress.get(),
  }));

  if (!mounted) return null;

  return (
    <Animated.View style={[styles.drawer, drawerStyle]} pointerEvents={open ? "auto" : "none"}>
      <View
        style={styles.content}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  drawer: {
    overflow: "hidden",
  },
  content: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
