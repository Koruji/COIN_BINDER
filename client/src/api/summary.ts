import { request } from "@/api/request";
import type { MonthSummary } from "@/types/summary";

export function getSummary(month: string): Promise<MonthSummary> {
  return request<MonthSummary>("GET", `/summary?month=${month}`);
}