import { defineSettings } from "./settingSchema";
import { DEFAULT_SETTING, settingSchema } from "./setting";
import { DEFAULT_FAB, fabSchema } from "./fab";

test("requires a reset decision for each new setting", () => {
  expect(() => defineSettings({ undecided: true })).toThrow("undecided");
  expect(DEFAULT_SETTING).not.toHaveProperty("fabClickAction");
  expect(DEFAULT_FAB.fabClickAction).toBe(0);
});

test("fills missing fields in partial scenes without merging service bindings", () => {
  const saved = {
    darkMode: true,
    popupDefaultView: "unknown",
    touchModes: "invalid",
    inputRule: { triggerTime: 0 },
    subtitleSetting: { enabled: false },
    fileTranslateSetting: { epub: { readerPreferences: { fontSize: 23 } } },
    imageTranslateSetting: { recognitionService: null },
    transApis: [],
  };
  const result = settingSchema.normalize(saved);
  expect(result).toMatchObject({
    darkMode: "dark",
    popupDefaultView: DEFAULT_SETTING.popupDefaultView,
    touchModes: DEFAULT_SETTING.touchModes,
    inputRule: { ...DEFAULT_SETTING.inputRule, triggerTime: 0 },
    subtitleSetting: {
      enabled: false,
      longSentenceThreshold: 100,
      showLoadNotification: true,
    },
    fileTranslateSetting: {
      epub: { readerPreferences: { fontSize: 23, pageWidth: 840 } },
    },
    imageTranslateSetting: { recognitionService: null },
    transApis: [],
  });
  expect(saved.subtitleSetting).toEqual({ enabled: false });
  expect(settingSchema.normalize(result)).toEqual(result);
});

test("resets only declared preferences, including deeply nested fields", () => {
  const saved = {
    uiLang: "ja",
    darkMode: "dark",
    shortcuts: {
      toggleTranslate: ["KeyA"],
      toggleTransOnly: ["KeyB"],
      future: ["KeyF"],
    },
    touchModes: [],
    httpTimeout: 360,
    autoTranslateClipboard: true,
    inputRule: {
      triggerTime: 900,
      toLang: "ja",
      apiSlug: "mine",
      blacklist: "a.test",
    },
    tranboxSetting: {
      triggerMode: "hover",
      apiSlugs: ["a", "b"],
      ttsApiSlug: "voice",
      aiDictPromptSlug: "prompt",
      skipLangs: ["de"],
    },
    mouseHoverSetting: { useMouseHover: true, bubbleStyle: "color: red" },
    subtitleSetting: {
      enabled: false,
      showLoadNotification: false,
      asrApiSlug: "asr",
      originStyle: "color: blue",
      termsList: ["table"],
    },
    fileTranslateSetting: {
      pdf: { parseMode: "text", layoutModel: "mine", recognitionService: null },
      epub: { readerPreferences: { fontSize: 22, future: true } },
    },
    imageTranslateSetting: { recognitionService: { apiSlug: "custom" } },
    future: { enabled: false },
  };
  const original = JSON.parse(JSON.stringify(saved));
  const result = settingSchema.reset(saved);
  expect(result).toEqual({
    ...original,
    darkMode: DEFAULT_SETTING.darkMode,
    shortcuts: { toggleTranslate: ["AltLeft", "KeyQ"], future: ["KeyF"] },
    touchModes: DEFAULT_SETTING.touchModes,
    httpTimeout: DEFAULT_SETTING.httpTimeout,
    autoTranslateClipboard: false,
    inputRule: { ...original.inputRule, triggerTime: 200 },
    tranboxSetting: { ...original.tranboxSetting, triggerMode: "click" },
    mouseHoverSetting: { ...original.mouseHoverSetting, useMouseHover: false },
    subtitleSetting: {
      ...original.subtitleSetting,
      enabled: true,
      showLoadNotification: true,
    },
    fileTranslateSetting: {
      pdf: { ...original.fileTranslateSetting.pdf, parseMode: "smart" },
      epub: { readerPreferences: { fontSize: 16, future: true } },
    },
  });
  expect(saved).toEqual(original);
  expect(settingSchema.reset(result)).toEqual(result);
});

test("forgets drag coordinates but preserves floating button site exceptions", () => {
  expect(
    fabSchema.reset({
      x: 100,
      y: 50,
      edge: "left",
      hideExceptionList: "a.test",
      size: 80,
      fabClickAction: 2,
    })
  ).toEqual({
    hideExceptionList: "a.test",
    size: DEFAULT_FAB.size,
    fabClickAction: DEFAULT_FAB.fabClickAction,
  });
});
