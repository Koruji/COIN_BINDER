import { renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";

import { useSideNav } from "../useSideNav";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockDimensions = jest.requireMock<{ default: jest.Mock }>(
  "react-native/Libraries/Utilities/useWindowDimensions",
).default;

afterEach(() => {
  jest.restoreAllMocks();
});

describe("useSideNav", () => {
  test.each([
    ["web", 1280, true],
    ["web", 768, true],
    ["web", 767, false],
    ["web", 390, false],
    ["ios", 1280, false],
    ["android", 390, false],
  ] as const)("on %s with a width of %i returns %s", async (os, width, expected) => {
    jest.replaceProperty(Platform, "OS", os as typeof Platform.OS);
    mockDimensions.mockReturnValue({ width, height: 800, scale: 1, fontScale: 1 });

    const { result } = await renderHook(() => useSideNav());

    expect(result.current).toBe(expected);
  });
});
