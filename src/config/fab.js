import { defineSettings, preference, preserve } from "./settingSchema";

export const FAB_MIN_OPACITY = 0.1;
export const FAB_MIN_SIZE = 24;
export const FAB_MAX_SIZE = 96;

export const FAB_CLICK_ACTION_MENU = 0;
export const FAB_CLICK_ACTION_TRANSLATE = 1;
export const FAB_CLICK_ACTION_POPUP = 2;

export const fabSchema = defineSettings({
  hideExceptionList: preserve(""),
  // Site exceptions invert this flag, so both values belong to the same rule.
  isHide: preserve(false),
  fabClickAction: preference(FAB_CLICK_ACTION_MENU),
  halfHide: preference(true),
  opacity: preference(1),
  size: preference(56),
  // Omitting the drag coordinates restores the viewport-relative position.
  x: preference(),
  y: preference(),
  edge: preference(),
});
export const DEFAULT_FAB = fabSchema.defaultValue;

// Older stored configurations do not contain appearance preferences.
export function normalizeFabAppearance(config) {
  return {
    halfHide:
      typeof config?.halfHide === "boolean"
        ? config.halfHide
        : DEFAULT_FAB.halfHide,
    opacity:
      typeof config?.opacity === "number" && Number.isFinite(config.opacity)
        ? Math.min(1, Math.max(FAB_MIN_OPACITY, config.opacity))
        : DEFAULT_FAB.opacity,
    size:
      typeof config?.size === "number" && Number.isFinite(config.size)
        ? Math.round(
            Math.min(FAB_MAX_SIZE, Math.max(FAB_MIN_SIZE, config.size))
          )
        : DEFAULT_FAB.size,
  };
}
