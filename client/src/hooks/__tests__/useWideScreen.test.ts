import { renderHook } from "@testing-library/react-native";

import { useWideScreen } from "../useWideScreen";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockDimensions = jest.requireMock<{ default: jest.Mock }>(
  "react-native/Libraries/Utilities/useWindowDimensions",
).default;

describe("useWideScreen", () => {
  test.each([
    [340, false],
    [599, false],
    [600, true],
    [700, true],
    [1023, true],
    [1024, false],
  ])("with a width of %i returns %s", async (width, expected) => {
    mockDimensions.mockReturnValue({ width, height: 800, scale: 1, fontScale: 1 });

    const { result } = await renderHook(() => useWideScreen());

    expect(result.current).toBe(expected);
  });
});
