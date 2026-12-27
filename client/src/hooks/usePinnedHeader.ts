import { useWindowDimensions } from "react-native";

export const PINNED_HEADER_MIN_HEIGHT = 500;

export function usePinnedHeader() {
  const { height } = useWindowDimensions();
  return height >= PINNED_HEADER_MIN_HEIGHT;
}
