import { clamp } from "@/utils/amount";

type FieldPosition = {
  top: number;
  height: number;
  offset: number;
  frameHeight: number;
  contentHeight: number;
  toEnd?: boolean;
};

export const FIELD_MARGIN = 32;

export function revealOffset({
  top,
  height,
  offset,
  frameHeight,
  contentHeight,
  toEnd = false,
}: FieldPosition) {
  const end = Math.max(contentHeight - frameHeight, 0);
  const wanted = toEnd ? end : Math.max(offset, top + height + FIELD_MARGIN - frameHeight);
  return clamp(Math.min(wanted, top - FIELD_MARGIN), 0, end);
}
