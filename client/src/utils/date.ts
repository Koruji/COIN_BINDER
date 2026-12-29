import { MONTH_NAMES } from "@/utils/period";

export function formatDay(isoDate: string): string {
  const date = new Date(isoDate);
  const day = date.getDate();
  const month = MONTH_NAMES[date.getMonth()].toLowerCase();

  return `${day === 1 ? "1er" : day} ${month} ${date.getFullYear()}`;
}
