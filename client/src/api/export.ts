import { request } from "@/api/request";
import type { DataExport } from "@/types/export";

export function getDataExport(): Promise<DataExport> {
  return request<DataExport>("GET", "/me/export");
}
