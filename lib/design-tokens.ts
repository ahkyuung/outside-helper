// Category/state colors that need a raw hex value (not a Tailwind class) —
// e.g. IconChip's `color` prop, which sets an inline backgroundColor.
// This is the single source of truth: tailwind.config.ts imports these
// constants for its `gray`/`meet`/`timer` theme colors instead of duplicating hex.

// tailwind.config.ts `gray` — design-guidelines.md §1, "준비 중 기능 아이콘".
export const DISABLED_ICON_COLOR = "#8E8E93";

// tailwind.config.ts `meet` — meet-scheduler-guidelines.md §1 category color.
export const MEET_COLOR = "#5856D6";

// tailwind.config.ts `timer` — timer-guidelines.md §1 category color.
export const TIMER_COLOR = "#AF52DE";

// smoking category color — smoking-guidelines.md §1: reuses the shared
// tint/blue token as-is (not a new hue) as the 흡연구역 category color.
export const SMOKING_COLOR = "#007AFF";
