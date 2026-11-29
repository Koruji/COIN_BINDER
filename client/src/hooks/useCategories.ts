import { useCallback, useEffect, useState } from "react";

import { getCategories } from "@/api/categories";
import { getExpensesByCategory } from "@/api/expenses";
import { getSummary } from "@/api/summary";
import { toCategoryRow } from "@/mappers/categories";
import { CategoryRow } from "@/types/categories";
import { MonthSummary } from "@/types/summary";
import { AppError, describeError } from "@/utils/errors";
import { Period, toIsoMonth } from "@/utils/period";

type MonthData = {
  month: string;
  categories: CategoryRow[];
  summary: MonthSummary;
};

type Failure = {
  month: string;
  error: AppError;
};

const NO_CATEGORIES: CategoryRow[] = [];

export function useCategories(period: Period) {
  const month = toIsoMonth(period);
  const [data, setData] = useState<MonthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [apiCategories, summary] = await Promise.all([
          getCategories(month),
          getSummary(month),
        ]);
        const categories = await Promise.all(
          apiCategories.map(async (category) =>
            toCategoryRow(category, await getExpensesByCategory(category.id)),
          ),
        );

        if (!cancelled) {
          setData({ month, categories, summary });
          setFailure(null);
        }
      } catch (e) {
        if (!cancelled) {
          setFailure({ month, error: describeError(e) });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [month, reloadCount]);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadCount((count) => count + 1);
  }, []);

  const current = data?.month === month ? data : null;
  const error = failure?.month === month ? failure.error : null;

  return {
    categories: current?.categories ?? NO_CATEGORIES,
    summary: current?.summary ?? null,
    loading: loading || (current === null && error === null),
    error,
    reload,
  };
}