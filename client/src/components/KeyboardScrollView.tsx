import { ComponentRef, ReactNode, useCallback, useEffect, useRef } from "react";
import {
  Keyboard,
  ScrollView,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from "react-native";

import { revealOffset } from "@/utils/keyboard";

type KeyboardScrollViewProps = {
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  toEnd?: boolean;
  children: ReactNode;
};

export function KeyboardScrollView({
  style,
  contentStyle,
  toEnd = false,
  children,
}: KeyboardScrollViewProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  const offset = useRef(0);
  const frameHeight = useRef(0);
  const contentHeight = useRef(0);

  const reveal = useCallback(() => {
    if (!Keyboard.isVisible()) return;

    const field = TextInput.State.currentlyFocusedInput();
    if (!field || !content.current) return;

    field.measureLayout(content.current, (_left, top, _width, height) => {
      const y = revealOffset({
        top,
        height,
        offset: offset.current,
        frameHeight: frameHeight.current,
        contentHeight: contentHeight.current,
        toEnd,
      });
      if (y !== offset.current) scroll.current?.scrollTo({ y });
    });
  }, [toEnd]);

  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", reveal);
    return () => subscription.remove();
  }, [reveal]);

  return (
    <ScrollView
      ref={scroll}
      style={style}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y;
      }}
      onLayout={(event) => {
        frameHeight.current = event.nativeEvent.layout.height;
        reveal();
      }}
      onContentSizeChange={(_width, height) => {
        contentHeight.current = height;
        reveal();
      }}
    >
      <View ref={content} style={contentStyle} collapsable={false} onFocus={reveal}>
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
  },
});
