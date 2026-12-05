export function qualificationLabel(
  unit: "experience_months" | "cefr" | "level",
  value: number | string,
  t: (message: string, values?: Record<string, string | number>) => string = (
    message,
    values = {},
  ) =>
    message.replace(/\{\{(\w+)\}\}/g, (placeholder, key: string) =>
      Object.hasOwn(values, key) ? String(values[key]) : placeholder,
    ),
) {
  if (unit === "experience_months") {
    return value === 1
      ? t("1 month of experience")
      : t("{{count}} months of experience", { count: value });
  }
  return unit === "cefr"
    ? `CEFR ${String(value)}`
    : t("level {{level}}/5", { level: value });
}
