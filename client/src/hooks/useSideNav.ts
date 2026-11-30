import { Platform, useWindowDimensions } from "react-native";

export const SIDE_NAV_MIN_WIDTH = 768;

export function useSideNav() {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= SIDE_NAV_MIN_WIDTH;
}
