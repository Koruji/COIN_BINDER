import { useWindowDimensions } from "react-native";
import { clamp } from "@/utils/amount";

const BASE_WIDTH = 390;
export const WIDE_MIN_WIDTH = 600;
export const DESKTOP_MIN_WIDTH = 1024;

export function scaleFor(width: number) {
  if (width >= DESKTOP_MIN_WIDTH) return 1.4;
  if (width >= WIDE_MIN_WIDTH) return 1;
  return clamp(width / BASE_WIDTH, 0.85, 1.1);
}

export function useScale() {
  const { width } = useWindowDimensions();
  return scaleFor(width);
}

export function scaled(value: number, scale: number) {
  return Math.round(value * scale * 100) / 100;
}
