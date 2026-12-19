import {
  CURRENT_SETTINGS_VERSION,
  KV_SETTING_KEY,
  STOKEY_FAB,
  STOKEY_SETTING,
  STOKEY_SYNC,
  getSettingVersion,
  settingSchema,
} from "../config";
import { fabSchema } from "../config/fab";
import { withTransaction } from "./storage";
import { waitForStorageOperations } from "./storageState";
import { scheduleDataSync } from "./sync";
import { canSyncDataset } from "./syncScope";

export async function resetPreferences() {
  // A field losing focus to the reset button may have just queued a save.
  await waitForStorageOperations([STOKEY_SETTING, STOKEY_FAB]);
  const { sync, menuChanged } = await withTransaction(async (tx) => {
    const previous = await tx.getObj(STOKEY_SETTING);
    if (getSettingVersion(previous) > CURRENT_SETTINGS_VERSION) {
      throw new Error("Cannot reset settings written by a newer client");
    }
    const { changed, value } = await tx.saveEdit(
      STOKEY_SETTING,
      settingSchema.reset
    );
    await tx.saveEdit(STOKEY_FAB, fabSchema.reset);
    return {
      sync: changed && (await tx.getObj(STOKEY_SYNC)),
      menuChanged:
        changed && previous?.contextMenuType !== value.contextMenuType,
    };
  });

  // This is an ordinary preferences edit. Keep the existing first-sync
  // policy and never schedule uploads for local-only floating button edits.
  if (
    sync?.syncKey &&
    sync.syncEncryptKey &&
    canSyncDataset(sync, KV_SETTING_KEY, true)
  ) {
    scheduleDataSync(["setting"]);
  }
  return { menuChanged };
}
