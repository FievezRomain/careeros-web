import { useRef, useState } from "react";
import { useI18n } from "../i18n/i18n";
import {
  directionSelectionSchema,
  type CareerDirection,
  type DirectionSelection,
  type DirectionSuggestion,
} from "./profile";

const kindLabels = {
  target_role: "Target role",
  target_sector: "Target sector",
  objective: "Career objective",
  work_preference: "Work preference",
  achievement: "Achievement",
  responsibility: "Responsibility",
  domain_knowledge: "Domain knowledge",
  constraint: "Constraint",
} as const;

const preferenceKinds = new Set([
  "target_role",
  "target_sector",
  "objective",
  "work_preference",
]);

export function CareerDirectionField({
  value,
  onChange,
  onSuggest,
}: {
  value: CareerDirection;
  onChange(value: CareerDirection): void;
  onSuggest(text: string): Promise<readonly DirectionSuggestion[]>;
}) {
  const { t } = useI18n();
  const [suggestions, setSuggestions] = useState<DirectionSelection[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "empty" | "error">(
    "idle",
  );
  const request = useRef(0);

  async function suggest() {
    const currentRequest = ++request.current;
    setStatus("loading");
    try {
      const results = await onSuggest(value.text.trim());
      if (request.current !== currentRequest) return;
      setSuggestions(results.map((item) => ({ ...item, label: item.excerpt })));
      setStatus(results.length ? "idle" : "empty");
    } catch {
      if (request.current === currentRequest) setStatus("error");
    }
  }

  function add(item: DirectionSelection) {
    const field = preferenceKinds.has(item.kind)
      ? "preferences"
      : "confirmedEvidence";
    const parsed = directionSelectionSchema.safeParse(item);
    if (!parsed.success || value[field].length === 20) return;
    onChange({ ...value, [field]: [...value[field], parsed.data] });
  }

  return (
    <div className="form-field">
      <label htmlFor="career-direction">
        {t("Career direction (optional)")}
      </label>
      <textarea
        id="career-direction"
        rows={3}
        maxLength={4000}
        placeholder={t("Describe a sector, career change or objective")}
        value={value.text}
        onChange={(event) => {
          ++request.current;
          setSuggestions([]);
          setStatus("idle");
          onChange({
            text: event.target.value,
            preferences: [],
            confirmedEvidence: [],
          });
        }}
      />
      <button
        type="button"
        disabled={!value.text.trim() || status === "loading"}
        onClick={() => void suggest()}
      >
        {t("Suggest preferences and evidence")}
      </button>
      {status === "loading" && (
        <p role="status">{t("Looking for suggestions…")}</p>
      )}
      {status === "empty" && <p role="status">{t("No suggestions found.")}</p>}
      {status === "error" && (
        <p role="status">
          {t("Suggestions are unavailable. You can still save the search.")}
        </p>
      )}
      {suggestions.map((item, index) => {
        const isPreference = preferenceKinds.has(item.kind);
        const selected = (
          isPreference ? value.preferences : value.confirmedEvidence
        ).some(
          (selection) =>
            selection.kind === item.kind && selection.excerpt === item.excerpt,
        );
        if (selected) return null;
        return (
          <div key={`${item.kind}:${item.excerpt}`}>
            <label>
              {t(kindLabels[item.kind])}
              <input
                maxLength={400}
                value={item.label}
                onChange={(event) => {
                  const label = event.target.value;
                  setSuggestions((items) =>
                    items.map((candidate, position) =>
                      position === index ? { ...candidate, label } : candidate,
                    ),
                  );
                }}
              />
            </label>
            <blockquote>{item.excerpt}</blockquote>
            <button
              type="button"
              disabled={!item.label.trim()}
              onClick={() => add(item)}
            >
              {t(
                isPreference
                  ? "Keep preference"
                  : "Confirm as profile evidence",
              )}
            </button>
          </div>
        );
      })}
      {(["preferences", "confirmedEvidence"] as const).map((field) =>
        value[field].map((item, index) => (
          <p key={`${field}:${item.kind}:${item.excerpt}`}>
            {t(kindLabels[item.kind])} · {item.label}{" "}
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  [field]: value[field].filter(
                    (_, position) => position !== index,
                  ),
                })
              }
            >
              {t("Remove")}
            </button>
          </p>
        )),
      )}
    </div>
  );
}
