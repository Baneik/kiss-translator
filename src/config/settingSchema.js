// A leaf is an atomic value, even when it contains an array or an object
// (service credentials and recognition bindings must never be deep-merged).
export const preference = (defaultValue, normalize) => ({
  defaultValue,
  resettable: true,
  normalize,
});
export const preserve = (defaultValue) => ({ defaultValue, resettable: false });

const isGroup = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export function defineSettings(fields) {
  const entries = Object.entries(fields);
  const defaults = {};
  for (const [key, field] of entries) {
    if (typeof field?.resettable !== "boolean") {
      throw new TypeError(`Missing reset policy for setting: ${key}`);
    }
    if (field.defaultValue !== undefined) defaults[key] = field.defaultValue;
  }

  return {
    defaultValue: defaults,
    resettable: true,
    normalize(value) {
      if (!isGroup(value)) return { ...defaults };
      const result = { ...value };
      for (const [key, field] of entries) {
        const saved = value[key];
        if (saved === undefined) {
          if (field.defaultValue !== undefined)
            result[key] = field.defaultValue;
        } else if (field.normalize) {
          result[key] = field.normalize(saved);
        } else if (
          field.resettable &&
          Array.isArray(field.defaultValue) &&
          !Array.isArray(saved)
        ) {
          result[key] = field.defaultValue;
        }
      }
      return result;
    },
    reset(value) {
      if (!isGroup(value)) throw new TypeError("Invalid settings group");
      // Patch the stored shape, not the normalized view. A reset must not
      // materialize missing services, run migrations or drop unknown fields.
      const result = { ...value };
      for (const [key, field] of entries) {
        if (!field.resettable || !Object.hasOwn(result, key)) continue;
        if (field.reset) result[key] = field.reset(result[key]);
        else if (field.defaultValue === undefined) delete result[key];
        else result[key] = field.defaultValue;
      }
      return result;
    },
  };
}
