import { act, renderHook, waitFor } from "@testing-library/react-native";

import { getCategories } from "@/api/categories";
import { getExpensesByCategory } from "@/api/expenses";
import { NetworkError } from "@/api/errors";
import { getSummary } from "@/api/summary";
import { MonthlyCategory } from "@/types/categories";
import { Expense } from "@/types/expenses";
import { useCategories } from "../useCategories";

jest.mock("@/api/categories");
jest.mock("@/api/expenses");
jest.mock("@/api/summary");

const mockGetCategories = jest.mocked(getCategories);
const mockGetExpenses = jest.mocked(getExpensesByCategory);
const mockGetSummary = jest.mocked(getSummary);

const october = { month: 9, year: 2026 };
const november = { month: 10, year: 2026 };
const summary = { month: "2026-10", expenses: 5430, categories_expenses: 5430 };

const makeCategory = (id: number, label: string, amount = 0): MonthlyCategory => ({
  id,
  user_id: 1,
  label,
  amount,
  ratio: 0,
  month: null,
  created_at: "2026-10-01T00:00:00Z",
});

const makeExpense = (id: number, categoryId: number, amount: number): Expense => ({
  id,
  label: `Expense ${id}`,
  user_id: 1,
  category_id: categoryId,
  month: "2026-10",
  amount,
  created_at: "2026-10-02T00:00:00Z",
});

describe("useCategories", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockGetSummary.mockResolvedValue(summary);
  });

  it("starts in a loading state", async () => {
    mockGetCategories.mockReturnValue(new Promise(() => {}));

    const { result } = await renderHook(() => useCategories(october));

    expect(result.current.loading).toBe(true);
    expect(result.current.categories).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("loads categories with their expenses", async () => {
    mockGetCategories.mockResolvedValue([
      makeCategory(1, "Courses", 5430),
      makeCategory(2, "Abonnements"),
    ]);
    mockGetExpenses.mockImplementation(async (id) =>
      id === 1 ? [makeExpense(10, 1, 5430)] : [],
    );

    const { result } = await renderHook(() => useCategories(october));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.categories).toEqual([
      {
        id: 1,
        name: "Courses",
        amount: 5430,
        ratio: 0,
        month: null,
        expenses: [{ id: 10, label: "Expense 10", amount: 5430, month: "2026-10" }],
      },
      { id: 2, name: "Abonnements", amount: 0, ratio: 0, month: null, expenses: [] },
    ]);
    expect(result.current.summary).toEqual(summary);
    expect(mockGetCategories).toHaveBeenCalledWith("2026-10");
    expect(mockGetSummary).toHaveBeenCalledWith("2026-10");
  });

  it("exposes the described error when the API fails", async () => {
    mockGetCategories.mockRejectedValue(new NetworkError());

    const { result } = await renderHook(() => useCategories(october));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error?.kind).toBe("offline");
    expect(result.current.categories).toEqual([]);
  });

  it("falls back to a server error for unknown rejections", async () => {
    mockGetCategories.mockRejectedValue("nope");

    const { result } = await renderHook(() => useCategories(october));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error?.kind).toBe("server");
  });

  it("reloads the data and clears a previous error", async () => {
    mockGetCategories.mockRejectedValueOnce(new Error("boom"));
    const { result } = await renderHook(() => useCategories(october));
    await waitFor(() => expect(result.current.error?.kind).toBe("server"));

    mockGetCategories.mockResolvedValue([makeCategory(1, "Courses")]);
    mockGetExpenses.mockResolvedValue([]);

    await act(async () => {
      result.current.reload();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.categories).toEqual([{ id: 1, name: "Courses", amount: 0, ratio: 0, month: null, expenses: [] }]);
  });

  it("keeps the data and the error until the retry answers", async () => {
    mockGetCategories.mockResolvedValueOnce([makeCategory(1, "Courses")]);
    mockGetExpenses.mockResolvedValue([]);
    const { result } = await renderHook(() => useCategories(october));
    await waitFor(() => expect(result.current.loading).toBe(false));

    mockGetCategories.mockRejectedValueOnce(new NetworkError());
    await act(async () => {
      result.current.reload();
    });

    expect(result.current.error?.kind).toBe("offline");
    expect(result.current.categories).toHaveLength(1);

    mockGetCategories.mockReturnValueOnce(new Promise(() => {}));
    await act(async () => {
      result.current.reload();
    });

    expect(result.current.loading).toBe(true);
    expect(result.current.error?.kind).toBe("offline");
  });

  it("switches back to loading while reloading", async () => {
    mockGetCategories.mockResolvedValueOnce([]);
    const { result } = await renderHook(() => useCategories(october));
    await waitFor(() => expect(result.current.loading).toBe(false));

    mockGetCategories.mockReturnValueOnce(new Promise(() => {}));
    await act(async () => {
      result.current.reload();
    });

    expect(result.current.loading).toBe(true);
  });

  it("ignores the result of an outdated request", async () => {
    let resolveFirst: (value: MonthlyCategory[]) => void = () => {};
    mockGetCategories.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirst = resolve;
      }),
    );
    const { result } = await renderHook(() => useCategories(october));

    mockGetCategories.mockResolvedValueOnce([makeCategory(2, "Recent")]);
    mockGetExpenses.mockResolvedValue([]);
    await act(async () => {
      result.current.reload();
    });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      resolveFirst([makeCategory(1, "Outdated")]);
    });

    expect(result.current.categories).toEqual([{ id: 2, name: "Recent", amount: 0, ratio: 0, month: null, expenses: [] }]);
    expect(result.current.loading).toBe(false);
  });

  it("hides the previous month while the next one loads", async () => {
    mockGetCategories.mockResolvedValueOnce([makeCategory(1, "Courses")]);
    mockGetExpenses.mockResolvedValue([]);
    const { result, rerender } = await renderHook(useCategories, { initialProps: october });
    await waitFor(() => expect(result.current.loading).toBe(false));

    mockGetCategories.mockReturnValueOnce(new Promise(() => {}));
    await rerender(november);

    expect(mockGetCategories).toHaveBeenLastCalledWith("2026-11");
    expect(result.current.categories).toEqual([]);
    expect(result.current.summary).toBeNull();
    expect(result.current.loading).toBe(true);
  });

  it("updates the amounts after a reload", async () => {
    mockGetCategories.mockResolvedValueOnce([makeCategory(1, "Courses", 5430)]);
    mockGetExpenses.mockResolvedValue([]);
    const { result } = await renderHook(() => useCategories(october));
    await waitFor(() => expect(result.current.loading).toBe(false));

    mockGetCategories.mockResolvedValueOnce([makeCategory(1, "Courses", 8690)]);
    mockGetSummary.mockResolvedValueOnce({ ...summary, expenses: 8690 });
    await act(async () => {
      result.current.reload();
    });

    expect(result.current.categories[0].amount).toBe(8690);
    expect(result.current.summary?.expenses).toBe(8690);
  });
});
