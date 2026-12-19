import {
  CURRENT_SETTINGS_VERSION,
  DEFAULT_SETTING,
  KV_RULES_KEY,
  KV_SETTING_KEY,
  STOKEY_DISABLED_SUB_RULES,
  STOKEY_FAB,
  STOKEY_RULES,
  STOKEY_SETTING,
  STOKEY_SYNC,
  STOKEY_WORDS,
  TERMINOLOGY_INDEX,
} from "../config";
import { resetPreferences } from "./resetPreferences";
import { storage } from "./storage";
import { enqueueStorageWrite } from "./storageState";
import { scheduleDataSync } from "./sync";

jest.mock("./client", () => ({ isExt: false, isGm: false }));
jest.mock("./browser", () => ({}));
jest.mock("./sync", () => ({ scheduleDataSync: jest.fn() }));

const sync = {
  syncKey: "fixture",
  syncEncryptKey: "fixture",
  syncUrl: "https://example.invalid",
  autoSync: true,
  syncDataTypes: ["setting", "rules"],
  syncMeta: {
    [KV_SETTING_KEY]: { syncAt: 10, updateAt: 12 },
    [KV_RULES_KEY]: { syncAt: 15, updateAt: 15 },
  },
};
const setting = {
  version: CURRENT_SETTINGS_VERSION,
  uiLang: "zh",
  darkMode: "dark",
  contextMenuType: 0,
  injectRules: false,
  subrulesList: [{ url: "https://example.invalid/rules", selected: true }],
  transApis: [
    { apiSlug: "mine", key: "fixture", pluginConfig: { model: "custom" } },
  ],
  prompts: [{ slug: "my-prompt" }],
  customStyles: [{ styleSlug: "my-style" }],
  blacklist: "private.test",
  csplist: "a.test",
  orilist: "b.test",
};

beforeEach(() => {
  localStorage.clear();
  scheduleDataSync.mockClear();
});
afterEach(() => jest.restoreAllMocks());

test("rebases on queued edits, preserves user data and schedules only one settings sync", async () => {
  const untouched = {
    [STOKEY_RULES]: [{ pattern: "*" }, { pattern: "example.org" }],
    [STOKEY_DISABLED_SUB_RULES]: { source: ["example.org"] },
    [STOKEY_WORDS]: { word: {} },
    [TERMINOLOGY_INDEX]: [{ id: "personal" }],
  };
  for (const [key, value] of Object.entries(untouched)) {
    await storage.setObj(key, value);
  }
  await storage.setObj(STOKEY_SYNC, sync);
  await storage.setObj(STOKEY_SETTING, setting);
  const latest = {
    ...setting,
    uiLang: "ja",
    inputRule: { triggerCount: 3, apiSlug: "mine" },
  };
  const pending = enqueueStorageWrite(STOKEY_SETTING, () =>
    storage.setObj(STOKEY_SETTING, latest)
  );
  await expect(resetPreferences()).resolves.toEqual({ menuChanged: true });
  await pending;
  expect(await storage.getObj(STOKEY_SETTING)).toEqual({
    ...latest,
    darkMode: DEFAULT_SETTING.darkMode,
    contextMenuType: DEFAULT_SETTING.contextMenuType,
    inputRule: {
      triggerCount: DEFAULT_SETTING.inputRule.triggerCount,
      apiSlug: "mine",
    },
  });
  for (const [key, value] of Object.entries(untouched)) {
    expect(await storage.getObj(key)).toEqual(value);
  }
  const updated = await storage.getObj(STOKEY_SYNC);
  expect(updated).toEqual({
    ...sync,
    syncMeta: {
      ...sync.syncMeta,
      [KV_SETTING_KEY]: { syncAt: 10, updateAt: expect.any(Number) },
    },
  });
  expect(updated.syncMeta[KV_SETTING_KEY].updateAt).toBeGreaterThan(12);
  expect(scheduleDataSync).toHaveBeenCalledWith(["setting"]);
  const write = jest.spyOn(Storage.prototype, "setItem");
  await expect(resetPreferences()).resolves.toEqual({ menuChanged: false });
  expect(write).not.toHaveBeenCalled();
  expect(scheduleDataSync).toHaveBeenCalledTimes(1);
});

test.each([
  { autoSync: false },
  { syncDataTypes: ["rules"] },
  { syncEncryptKey: "" },
])("honors local sync selection and credentials %j", async (options) => {
  await storage.setObj(STOKEY_SYNC, { ...sync, ...options });
  await storage.setObj(STOKEY_SETTING, setting);
  await resetPreferences();
  expect((await storage.getObj(STOKEY_SETTING)).darkMode).toBe("auto");
  expect(scheduleDataSync).not.toHaveBeenCalled();
});

test("a floating button reset never writes settings or touches sync metadata", async () => {
  await storage.setObj(STOKEY_SYNC, sync);
  await storage.setObj(STOKEY_FAB, {
    size: 80,
    isHide: true,
    hideExceptionList: "example.org",
  });
  await resetPreferences();
  expect(await storage.getObj(STOKEY_FAB)).toEqual({
    size: 56,
    isHide: true,
    hideExceptionList: "example.org",
  });
  expect(await storage.getObj(STOKEY_SETTING)).toBeNull();
  expect(await storage.getObj(STOKEY_SYNC)).toEqual(sync);
  expect(scheduleDataSync).not.toHaveBeenCalled();
});

test("a failed floating button write rolls back the settings and revision", async () => {
  await storage.setObj(STOKEY_SYNC, sync);
  await storage.setObj(STOKEY_SETTING, setting);
  await storage.setObj(STOKEY_FAB, { size: 84 });
  const setItem = Storage.prototype.setItem;
  jest
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(function (key, value) {
      if (key === STOKEY_FAB) throw new Error("quota");
      setItem.call(this, key, value);
    });
  await expect(resetPreferences()).rejects.toThrow("quota");
  expect(await storage.getObj(STOKEY_SETTING)).toEqual(setting);
  expect(await storage.getObj(STOKEY_FAB)).toEqual({ size: 84 });
  expect(await storage.getObj(STOKEY_SYNC)).toEqual(sync);
  expect(scheduleDataSync).not.toHaveBeenCalled();
});
