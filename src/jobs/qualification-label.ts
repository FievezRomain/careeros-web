export function qualificationLabel(
  unit: "experience_months" | "cefr" | "level",
  value: number | string,
) {
  if (unit === "experience_months") {
    return value === 1
      ? "1 month of experience"
      : `${String(value)} months of experience`;
  }
  return unit === "cefr" ? `CEFR ${String(value)}` : `level ${String(value)}/5`;
}
