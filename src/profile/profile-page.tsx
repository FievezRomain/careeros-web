import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { CareerDirectionField } from "./career-direction";

import {
  inputFromItem,
  profileItemInputSchema,
  searchCriteriaInputSchema,
  type ProfileItem,
  type ProfileItemInput,
  type ProfileItemKind,
  type SearchCriteriaInput,
  type SearchCriteriaSnapshot,
} from "./profile";
import { useProfilePort } from "./profile-context";
import {
  ProfileAccessDeniedError,
  ProfileValidationError,
} from "./profile-port";
import { useI18n } from "../i18n/i18n";

type ProfileState =
  | Readonly<{ status: "loading" }>
  | Readonly<{
      status: "ready";
      items: readonly ProfileItem[];
      search: SearchCriteriaSnapshot | null;
    }>
  | Readonly<{ status: "denied" }>
  | Readonly<{ status: "error" }>;

function itemTitle(item: ProfileItem): string {
  if (item.kind === "experience") return item.title;
  if (item.kind === "education") return item.qualification;
  return item.name;
}

const kindLabels: Record<ProfileItemKind, string> = {
  experience: "Experience",
  education: "Education",
  skill: "Skill",
};

const levelLabels: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  expert: "Expert",
};

function itemDetail(
  item: ProfileItem,
  t: (message: string, values?: Record<string, string | number>) => string,
): string {
  if (item.kind === "experience") return item.employer;
  if (item.kind === "education") return item.institution;
  return item.level === undefined
    ? t("Self-declared skill")
    : t("{{level}} · self-declared", {
        level: t(levelLabels[item.level] ?? item.level),
      });
}

function replaceItem(
  items: readonly ProfileItem[],
  saved: ProfileItem,
): readonly ProfileItem[] {
  const index = items.findIndex((item) => item.itemId === saved.itemId);
  if (index < 0) return [...items, saved];
  return items.map((item) => (item.itemId === saved.itemId ? saved : item));
}

export function ProfilePage() {
  const profile = useProfilePort();
  const { t } = useI18n();
  const [state, setState] = useState<ProfileState>({ status: "loading" });
  const [editing, setEditing] = useState<ProfileItem | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [notice, setNotice] = useState("");

  const load = useCallback(() => {
    void Promise.all([profile.list(), profile.getSearchCriteria()]).then(
      ([items, search]) => {
        setState({ status: "ready", items, search });
      },
      (error: unknown) => {
        setState(
          error instanceof ProfileAccessDeniedError
            ? { status: "denied" }
            : { status: "error" },
        );
      },
    );
  }, [profile]);

  useEffect(load, [load]);

  if (state.status === "loading") {
    return (
      <main className="profile-state" role="status">
        <span className="state-spinner" aria-hidden="true" />
        <h1>{t("Loading your profile…")}</h1>
        <p>{t("We are retrieving only the facts owned by your account.")}</p>
      </main>
    );
  }

  if (state.status === "denied") {
    return (
      <main className="profile-state" role="alert">
        <p className="eyebrow">{t("Access required")}</p>
        <h1>{t("Your profile could not be opened.")}</h1>
        <p>
          {t("Your session does not currently allow access to profile data.")}
        </p>
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="profile-state" role="alert">
        <p className="eyebrow">{t("Temporary issue")}</p>
        <h1>{t("Your profile is unavailable.")}</h1>
        <p>{t("No changes were made. Try loading it again.")}</p>
        <button
          className="secondary-button"
          type="button"
          onClick={() => {
            setState({ status: "loading" });
            load();
          }}
        >
          {t("Try again")}
        </button>
      </main>
    );
  }

  const save = async (input: ProfileItemInput): Promise<void> => {
    try {
      const saved = await profile.save(
        input,
        editing === null ? undefined : editing.itemId,
      );
      setState((current) =>
        current.status === "ready"
          ? {
              status: "ready",
              items: replaceItem(current.items, saved),
              search: current.search,
            }
          : current,
      );
      setEditing(null);
      setFormVersion((value) => value + 1);
      setNotice(t("Profile fact saved."));
    } catch (error) {
      if (error instanceof ProfileAccessDeniedError) {
        setEditing(null);
        setState({ status: "denied" });
      }
      throw error;
    }
  };

  const saveSearch = async (input: SearchCriteriaInput): Promise<void> => {
    try {
      const search = await profile.saveSearchCriteria(
        input,
        `search-${globalThis.crypto.randomUUID()}`,
      );
      setState((current) =>
        current.status === "ready" ? { ...current, search } : current,
      );
      setNotice(t("Automatic search criteria saved."));
    } catch (error) {
      if (error instanceof ProfileAccessDeniedError) {
        setState({ status: "denied" });
      }
      throw error;
    }
  };

  const transitionSearch = async (
    searchState: "active" | "paused",
  ): Promise<void> => {
    try {
      const search = await profile.setSearchState(
        searchState,
        `search-${globalThis.crypto.randomUUID()}`,
      );
      setState((current) =>
        current.status === "ready" ? { ...current, search } : current,
      );
      setNotice(
        searchState === "active"
          ? t("Automatic search resumed.")
          : t("Automatic search paused."),
      );
    } catch (error) {
      if (error instanceof ProfileAccessDeniedError) {
        setState({ status: "denied" });
      }
      throw error;
    }
  };

  return (
    <main className="profile-page">
      <header className="profile-heading">
        <div>
          <p className="eyebrow">{t("Verified profile")}</p>
          <h1>{t("Build your professional evidence.")}</h1>
          <p className="lead">
            {t(
              "Add only facts you can stand behind. Direct entries are recorded as user-confirmed and remain traceable to their source.",
            )}
          </p>
        </div>
        <div className="profile-progress" aria-label={t("Profile progress")}>
          <strong>{state.items.length}</strong>
          <span>
            {state.items.length === 1 ? t("saved fact") : t("saved facts")}
          </span>
        </div>
      </header>
      {notice.length > 0 && (
        <p className="success-message profile-notice" role="status">
          {notice}
        </p>
      )}

      <SearchCriteriaPanel
        key={state.search?.criteriaVersionId ?? "new-search"}
        snapshot={state.search}
        onSave={saveSearch}
        onTransition={transitionSearch}
        onSuggestDirection={(text) => profile.suggestCareerDirection(text)}
        onSuggestRoles={() => profile.suggestRoleFamilies()}
      />

      <div className="profile-layout">
        <section aria-labelledby="saved-facts-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{t("Your evidence")}</p>
              <h2 id="saved-facts-title">{t("Saved facts")}</h2>
            </div>
          </div>
          {state.items.length === 0 ? (
            <div className="empty-profile">
              <h3>{t("Start with one fact.")}</h3>
              <p>{t("Add an experience, education item or skill to begin.")}</p>
            </div>
          ) : (
            <ul className="profile-items">
              {state.items.map((item) => (
                <li key={item.itemId}>
                  <div>
                    <span className="fact-kind">
                      {t(kindLabels[item.kind])}
                    </span>
                    <h3>{itemTitle(item)}</h3>
                    <p>{itemDetail(item, t)}</p>
                  </div>
                  <div className="fact-actions">
                    <span className={`fact-status ${item.validationStatus}`}>
                      {item.validationStatus === "userConfirmed"
                        ? t("Confirmed")
                        : t("Needs confirmation")}
                    </span>
                    <button
                      className="text-button dark"
                      type="button"
                      onClick={() => {
                        setEditing(item);
                      }}
                    >
                      {t("Edit")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <ProfileForm
          key={editing?.itemId ?? `new-${formVersion.toString()}`}
          editing={editing}
          onCancel={() => {
            setEditing(null);
          }}
          onSave={save}
        />
      </div>
    </main>
  );
}

function listField(form: FormData, name: string): string[] {
  return commaSeparatedValues(field(form, name));
}

function commaSeparatedValues(value: string): string[] {
  return value
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

function searchDraftFromForm(form: FormData) {
  const remotePolicy = field(form, "remotePolicy");
  const cadenceDays = field(form, "cadenceDays");
  const directionRoleFamilies = listField(form, "directionRoleFamilies");
  return {
    targetRoles: listField(form, "targetRoles"),
    ...(directionRoleFamilies.length ? { directionRoleFamilies } : {}),
    locations: listField(form, "locations"),
    remotePolicy,
    ...(remotePolicy === "hybrid" && cadenceDays !== ""
      ? {
          hybridCadence: {
            unit: field(form, "cadenceUnit"),
            days: Number(cadenceDays),
            strength: field(form, "cadenceStrength"),
          },
        }
      : {}),
    contractTypes: listField(form, "contractTypes"),
    exclusions: listField(form, "exclusions"),
    minimumScore: Number(field(form, "minimumScore")),
    schedule: {
      timezone: field(form, "timezone"),
      windowStart: field(form, "windowStart"),
      windowEnd: field(form, "windowEnd"),
    },
  };
}

function SearchCriteriaPanel({
  snapshot,
  onSave,
  onTransition,
  onSuggestDirection,
  onSuggestRoles,
}: Readonly<{
  snapshot: SearchCriteriaSnapshot | null;
  onSave(input: SearchCriteriaInput): Promise<void>;
  onTransition(state: "active" | "paused"): Promise<void>;
  onSuggestDirection: React.ComponentProps<
    typeof CareerDirectionField
  >["onSuggest"];
  onSuggestRoles(): Promise<readonly string[]>;
}>) {
  const { locale, t } = useI18n();
  const [remotePolicy, setRemotePolicy] = useState(
    snapshot?.criteria.remotePolicy ?? "any",
  );
  const savedCadence = snapshot?.criteria.hybridCadence;
  const [direction, setDirection] = useState(
    snapshot?.criteria.careerDirection ?? {
      text: "",
      preferences: [],
      confirmedEvidence: [],
    },
  );
  const [roleFamilies, setRoleFamilies] = useState(
    snapshot?.criteria.directionRoleFamilies?.join(", ") ?? "",
  );
  const [roleSuggestions, setRoleSuggestions] = useState<readonly string[]>([]);
  const [roleStatus, setRoleStatus] = useState<
    "idle" | "loading" | "empty" | "error"
  >("idle");
  const approvedRoles = commaSeparatedValues(roleFamilies);
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [message, setMessage] = useState("");
  const schedule = snapshot?.schedule ?? {
    timezone: "Europe/Paris",
    windowStart: "08:00",
    windowEnd: "10:00",
  };

  async function suggestRoles() {
    setRoleStatus("loading");
    try {
      const suggestions = await onSuggestRoles();
      setRoleSuggestions(suggestions);
      setRoleStatus(suggestions.length ? "idle" : "empty");
    } catch {
      setRoleStatus("error");
    }
  }

  const submit = (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    const parsed = searchCriteriaInputSchema.safeParse({
      ...searchDraftFromForm(new FormData(event.currentTarget)),
      ...(direction.text.trim() ? { careerDirection: direction } : {}),
    });
    if (!parsed.success) {
      setStatus("error");
      setMessage(
        locale === "en"
          ? (parsed.error.issues[0]?.message ??
              t("Review the search criteria."))
          : t("Review the search criteria."),
      );
      return;
    }
    setStatus("saving");
    setMessage("");
    void onSave(parsed.data).then(
      () => {
        setStatus("idle");
      },
      (error: unknown) => {
        if (error instanceof ProfileAccessDeniedError) return;
        setStatus("error");
        setMessage(
          error instanceof ProfileValidationError
            ? t("The service rejected these search criteria.")
            : t("The automatic search could not be updated."),
        );
      },
    );
  };

  const transition = () => {
    if (snapshot === null) return;
    setStatus("saving");
    const next = snapshot.state === "active" ? "paused" : "active";
    void onTransition(next).then(
      () => {
        setStatus("idle");
      },
      (error: unknown) => {
        if (error instanceof ProfileAccessDeniedError) return;
        setStatus("error");
        setMessage(t("The automatic search state could not be updated."));
      },
    );
  };

  return (
    <section className="profile-editor" aria-labelledby="search-criteria-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t("Daily discovery")}</p>
          <h2 id="search-criteria-title">
            {t("Automatic opportunity search")}
          </h2>
          <p>
            {snapshot === null
              ? t("Not active · default schedule shown below")
              : t("{{state}} · criteria version {{version}}", {
                  state:
                    snapshot.state === "active" ? t("Active") : t("Paused"),
                  version: snapshot.version,
                })}
            {" · "}
            {schedule.timezone} {schedule.windowStart}–{schedule.windowEnd}
          </p>
        </div>
        {snapshot !== null && (
          <button
            className="secondary-button"
            type="button"
            disabled={status === "saving"}
            onClick={transition}
          >
            {snapshot.state === "active"
              ? t("Pause search")
              : t("Resume search")}
          </button>
        )}
      </div>
      <p className="lead">
        {t(
          "Role, skill, experience, location, work-preference and criteria changes request rematching. Contact and presentation changes do not.",
        )}
      </p>
      <form onSubmit={submit} noValidate>
        <label>
          {t("Role hints")} <span>{t("Optional, comma separated")}</span>
          <input
            name="targetRoles"
            defaultValue={snapshot?.criteria.targetRoles.join(", ") ?? ""}
          />
        </label>
        <div className="wide-field">
          <CareerDirectionField
            value={direction}
            onChange={setDirection}
            onSuggest={onSuggestDirection}
          />
        </div>
        <div className="wide-field">
          <label>
            {t("Approved role families")}
            <input
              name="directionRoleFamilies"
              value={roleFamilies}
              onChange={(event) => setRoleFamilies(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="secondary-button"
            disabled={roleStatus === "loading"}
            onClick={() => void suggestRoles()}
          >
            {t("Suggest roles from your saved profile")}
          </button>
          {roleStatus === "loading" && (
            <p role="status">{t("Looking for suggestions…")}</p>
          )}
          {roleStatus === "empty" && (
            <p role="status">
              {t(
                "No role families could be suggested from your saved profile.",
              )}
            </p>
          )}
          {roleStatus === "error" && (
            <p role="status">
              {t(
                "Role suggestions are unavailable. You can still add your own.",
              )}
            </p>
          )}
          {roleSuggestions
            .filter(
              (suggestion) =>
                !approvedRoles.some(
                  (role) => role.toLowerCase() === suggestion.toLowerCase(),
                ),
            )
            .map((suggestion) => (
              <button
                type="button"
                className="secondary-button"
                key={suggestion}
                disabled={approvedRoles.length >= 10}
                onClick={() =>
                  setRoleFamilies([...approvedRoles, suggestion].join(", "))
                }
              >
                {t("Keep {{role}}", { role: suggestion })}
              </button>
            ))}
        </div>
        <label>
          {t("Locations")} <span>{t("Comma separated")}</span>
          <input
            name="locations"
            defaultValue={snapshot?.criteria.locations.join(", ") ?? ""}
          />
        </label>
        <label>
          {t("Remote policy")}
          <select
            name="remotePolicy"
            value={remotePolicy}
            onChange={(event) => {
              const mode = event.currentTarget.value;
              if (
                mode === "any" ||
                mode === "remote" ||
                mode === "hybrid" ||
                mode === "onsite"
              ) {
                setRemotePolicy(mode);
              }
            }}
          >
            <option value="any">{t("Any")}</option>
            <option value="remote">{t("Remote")}</option>
            <option value="hybrid">{t("Hybrid")}</option>
            <option value="onsite">{t("On-site")}</option>
          </select>
        </label>
        {remotePolicy === "hybrid" && (
          <fieldset>
            <legend>{t("Hybrid cadence (optional)")}</legend>
            <label>
              {t("Cadence unit")}
              <select
                name="cadenceUnit"
                defaultValue={savedCadence?.unit ?? "remote_days_per_week"}
              >
                <option value="remote_days_per_week">
                  {t("Minimum remote days per week")}
                </option>
                <option value="onsite_days_per_month">
                  {t("Maximum on-site days per month")}
                </option>
              </select>
            </label>
            <label>
              {t("Number of days")}
              <input
                name="cadenceDays"
                type="number"
                min="0"
                max="31"
                step="1"
                defaultValue={savedCadence?.days ?? ""}
              />
            </label>
            <label>
              {t("Cadence strength")}
              <select
                name="cadenceStrength"
                defaultValue={savedCadence?.strength ?? "preferred"}
              >
                <option value="preferred">{t("Preferred")}</option>
                <option value="required">{t("Required")}</option>
              </select>
            </label>
          </fieldset>
        )}
        <label>
          {t("Contract types")} <span>{t("Comma separated")}</span>
          <input
            name="contractTypes"
            defaultValue={snapshot?.criteria.contractTypes.join(", ") ?? ""}
          />
        </label>
        <label>
          {t("Exclusions")} <span>{t("Optional, comma separated")}</span>
          <input
            name="exclusions"
            defaultValue={snapshot?.criteria.exclusions.join(", ") ?? ""}
          />
        </label>
        <label>
          {t("Minimum recommendation score")}
          <input
            name="minimumScore"
            type="number"
            min="0"
            max="100"
            defaultValue={snapshot?.criteria.minimumScore ?? 70}
          />
        </label>
        <label>
          {t("Timezone")}
          <select name="timezone" defaultValue={schedule.timezone}>
            <option value="Europe/Paris">Europe/Paris</option>
            <option value="UTC">UTC</option>
          </select>
        </label>
        <label>
          {t("Daily start")}
          <input
            name="windowStart"
            type="time"
            defaultValue={schedule.windowStart}
          />
        </label>
        <label>
          {t("Daily end")}
          <input
            name="windowEnd"
            type="time"
            defaultValue={schedule.windowEnd}
          />
        </label>
        {message.length > 0 && (
          <p className="error-message" role="alert">
            {message}
          </p>
        )}
        <div className="form-actions wide-field">
          <button
            className="primary-button"
            type="submit"
            disabled={status === "saving"}
          >
            {status === "saving"
              ? t("Saving…")
              : snapshot === null
                ? t("Activate search")
                : t("Save criteria")}
          </button>
        </div>
      </form>
    </section>
  );
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalField(form: FormData, name: string): Record<string, string> {
  const value = field(form, name);
  return value.length === 0 ? {} : { [name]: value };
}

function draftFromForm(form: FormData): unknown {
  const kind = field(form, "kind");
  if (kind === "experience") {
    const current = form.get("current") === "on";
    return {
      kind,
      title: field(form, "title"),
      employer: field(form, "employer"),
      startDate: field(form, "startDate"),
      current,
      ...optionalField(form, "description"),
      ...(current ? {} : optionalField(form, "endDate")),
    };
  }
  if (kind === "education") {
    const current = form.get("current") === "on";
    return {
      kind,
      institution: field(form, "institution"),
      qualification: field(form, "qualification"),
      startDate: field(form, "startDate"),
      current,
      ...optionalField(form, "fieldOfStudy"),
      ...(current ? {} : optionalField(form, "endDate")),
    };
  }
  return {
    kind,
    name: field(form, "name"),
    ...optionalField(form, "level"),
  };
}

function ProfileForm({
  editing,
  onCancel,
  onSave,
}: Readonly<{
  editing: ProfileItem | null;
  onCancel(): void;
  onSave(input: ProfileItemInput): Promise<void>;
}>) {
  const { locale, t } = useI18n();
  const initial = editing === null ? null : inputFromItem(editing);
  const [kind, setKind] = useState<ProfileItemKind>(
    initial?.kind ?? "experience",
  );
  const [current, setCurrent] = useState(
    initial !== null && initial.kind !== "skill" ? initial.current : false,
  );
  const [status, setStatus] = useState<
    "idle" | "saving" | "validation" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  const submit = (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    const parsed = profileItemInputSchema.safeParse(
      draftFromForm(new FormData(event.currentTarget)),
    );
    if (!parsed.success) {
      setStatus("validation");
      setMessage(
        locale === "en"
          ? (parsed.error.issues[0]?.message ??
              t("Review the highlighted values."))
          : t("Review the highlighted values."),
      );
      return;
    }

    setStatus("saving");
    setMessage("");
    void onSave(parsed.data).then(
      () => undefined,
      (error: unknown) => {
        if (error instanceof ProfileAccessDeniedError) return;
        setStatus(
          error instanceof ProfileValidationError ? "validation" : "error",
        );
        setMessage(
          error instanceof ProfileValidationError
            ? t(
                "The service rejected these values. Review the form and try again.",
              )
            : t("This fact could not be saved. No changes were made."),
        );
      },
    );
  };

  return (
    <section className="profile-editor" aria-labelledby="profile-editor-title">
      <p className="eyebrow">
        {editing === null ? t("Add evidence") : t("Correct evidence")}
      </p>
      <h2 id="profile-editor-title">
        {editing === null
          ? t("Add a profile fact")
          : t("Edit {{title}}", { title: itemTitle(editing) })}
      </h2>
      <form onSubmit={submit} noValidate>
        <label>
          {t("Fact type")}
          <select
            name="kind"
            value={kind}
            disabled={editing !== null}
            onChange={(event) => {
              setKind(event.target.value as ProfileItemKind);
            }}
          >
            <option value="experience">{t("Experience")}</option>
            <option value="education">{t("Education")}</option>
            <option value="skill">{t("Skill")}</option>
          </select>
          {editing !== null && <input type="hidden" name="kind" value={kind} />}
        </label>

        {kind === "experience" && (
          <>
            <label>
              {t("Role title")}
              <input
                name="title"
                defaultValue={initial?.kind === kind ? initial.title : ""}
              />
            </label>
            <label>
              {t("Employer")}
              <input
                name="employer"
                defaultValue={initial?.kind === kind ? initial.employer : ""}
              />
            </label>
            <label className="wide-field">
              {t("Description")} <span>{t("Optional")}</span>
              <textarea
                name="description"
                rows={4}
                defaultValue={initial?.kind === kind ? initial.description : ""}
              />
            </label>
          </>
        )}

        {kind === "education" && (
          <>
            <label>
              {t("Institution")}
              <input
                name="institution"
                defaultValue={initial?.kind === kind ? initial.institution : ""}
              />
            </label>
            <label>
              {t("Qualification")}
              <input
                name="qualification"
                defaultValue={
                  initial?.kind === kind ? initial.qualification : ""
                }
              />
            </label>
            <label className="wide-field">
              {t("Field of study")} <span>{t("Optional")}</span>
              <input
                name="fieldOfStudy"
                defaultValue={
                  initial?.kind === kind ? initial.fieldOfStudy : ""
                }
              />
            </label>
          </>
        )}

        {kind === "skill" ? (
          <>
            <label>
              {t("Skill name")}
              <input
                name="name"
                defaultValue={initial?.kind === kind ? initial.name : ""}
              />
            </label>
            <label>
              {t("Self-declared level")} <span>{t("Optional")}</span>
              <select
                name="level"
                defaultValue={initial?.kind === kind ? initial.level : ""}
              >
                <option value="">{t("Not specified")}</option>
                <option value="beginner">{t("Beginner")}</option>
                <option value="intermediate">{t("Intermediate")}</option>
                <option value="advanced">{t("Advanced")}</option>
                <option value="expert">{t("Expert")}</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              {t("Start date")}
              <input
                type="date"
                name="startDate"
                defaultValue={initial?.kind === kind ? initial.startDate : ""}
              />
            </label>
            <label>
              {t("End date")} <span>{t("Optional")}</span>
              <input
                type="date"
                name="endDate"
                disabled={current}
                defaultValue={initial?.kind === kind ? initial.endDate : ""}
              />
            </label>
            <label className="checkbox-field wide-field">
              <input
                type="checkbox"
                name="current"
                checked={current}
                onChange={(event) => {
                  setCurrent(event.target.checked);
                }}
              />
              {t("This is current")}
            </label>
          </>
        )}

        {message.length > 0 && (
          <p className="error-message" role="alert">
            {message}
          </p>
        )}

        <div className="form-actions wide-field">
          <button
            className="primary-button"
            type="submit"
            disabled={status === "saving"}
          >
            {status === "saving"
              ? t("Saving…")
              : editing === null
                ? t("Add fact")
                : t("Save changes")}
          </button>
          {editing !== null && (
            <button
              className="secondary-button"
              type="button"
              onClick={onCancel}
            >
              {t("Cancel")}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
