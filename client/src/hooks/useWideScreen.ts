import { useWindowDimensions } from "react-native";

import { DESKTOP_MIN_WIDTH, WIDE_MIN_WIDTH } from "@/hooks/useScale";

export const WIDE_CONTENT_WIDTH = 900;

export function useWideScreen() {
  const { width } = useWindowDimensions();
  return width >= WIDE_MIN_WIDTH && width < DESKTOP_MIN_WIDTH;
}
