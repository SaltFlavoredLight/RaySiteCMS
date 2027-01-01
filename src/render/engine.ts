type DataMap = Record<string, unknown>;

const isRecord = (val: unknown): val is DataMap =>
  typeof val === "object" && val !== null && !Array.isArray(val);

const hasKey = (obj: DataMap, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

const toText = (val: unknown): string => {
  if (val == null) return "";
  if (typeof val === "object") return JSON.stringify(val) ?? "";
  return String(val);
};

const renderDynamicTemplate = (template: string, data: DataMap = {}): string => {
  if (typeof template !== "string" || !isRecord(data)) return "";

  return template.replace(/\{\{([\s\S]*?)\}\}/g, (_match, rawPath: string) => {
    const keys = rawPath.split(":").map((k) => k.trim());
    if (keys.some((k) => !k)) return "";

    // Drop 'raysite' prefix if it isn't an own key on root data
    if (!hasKey(data, keys[0]) && keys[0].toLowerCase() === "raysite") {
      keys.shift();
    }
    if (!keys.length) return "";

    let current: unknown = data;

    for (const key of keys) {
      if (!isRecord(current)) return "";

      const lowerKey = key.toLowerCase();
      const matchKey = hasKey(current, key)
        ? key
        : Object.keys(current).find((k) => k.toLowerCase() === lowerKey);

      if (!matchKey || !hasKey(current, matchKey)) return "";
      current = current[matchKey];
    }

    return toText(current);
  });
};

const renderEngine = (data: { template?: unknown } & DataMap): string =>
  isRecord(data) && typeof data.template === "string"
    ? renderDynamicTemplate(data.template, data)
    : "";

export { renderDynamicTemplate };
export default renderEngine;