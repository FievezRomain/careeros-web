import {
  ErrorResponse,
  UserManager,
  WebStorageStateStore,
  type User,
  type UserManagerSettings,
} from "oidc-client-ts";

import type { WebEnvironment } from "../config/environment";
import {
  safeReturnTo,
  type AccessTokenPort,
  type AuthenticatedSession,
  type CompletedSignIn,
  type SessionListener,
  type SessionPort,
} from "./session";

type SignInState = Readonly<{ returnTo: string }>;
type Activity = Readonly<{
  subject: string;
  lastUse: number;
}>;
const inactivityMs = 5 * 24 * 60 * 60 * 1_000;
const renewalDenied = new Set([
  "invalid_grant",
  "login_required",
  "interaction_required",
]);

type SessionEvents = Pick<
  UserManager["events"],
  | "addUserLoaded"
  | "removeUserLoaded"
  | "addUserUnloaded"
  | "removeUserUnloaded"
>;

export type OidcUserManager = Pick<
  UserManager,
  | "getUser"
  | "removeUser"
  | "signinRedirect"
  | "signinRedirectCallback"
  | "signinSilent"
  | "signoutRedirect"
> & { readonly events: SessionEvents };

function isSignInState(value: unknown): value is SignInState {
  return (
    typeof value === "object" &&
    value !== null &&
    "returnTo" in value &&
    typeof value.returnTo === "string"
  );
}

function toSession(user: User): AuthenticatedSession {
  const displayName =
    user.profile.name ?? user.profile.preferred_username ?? "CareerOS user";
  return {
    user: {
      subject: user.profile.sub,
      displayName,
    },
  };
}

export function oidcSettings(
  environment: WebEnvironment,
  storage: Storage,
  transactionStorage: Storage = window.sessionStorage,
): UserManagerSettings {
  return {
    authority: environment.VITE_OIDC_AUTHORITY,
    client_id: environment.VITE_OIDC_CLIENT_ID,
    redirect_uri: environment.VITE_OIDC_REDIRECT_URI,
    post_logout_redirect_uri: environment.VITE_OIDC_POST_LOGOUT_REDIRECT_URI,
    response_type: "code",
    scope:
      "openid profile email profile:read profile:write jobs:read matching:recommendations:read resume:drafts:generate resume:versions:read resume:versions:write resume:versions:approve ats:extractions:read applications:read applications:write applications:approve",
    loadUserInfo: false,
    automaticSilentRenew: false,
    userStore: new WebStorageStateStore({
      prefix: "careeros.user.",
      store: storage,
    }),
    stateStore: new WebStorageStateStore({
      prefix: "careeros.state.",
      store: transactionStorage,
    }),
  };
}

export class OidcSession implements SessionPort, AccessTokenPort {
  readonly #manager: OidcUserManager;
  readonly #activityKey: string;
  readonly #userKey: string;
  #pending: Promise<unknown> = Promise.resolve();
  #activeRequest: Promise<AuthenticatedSession | null> | undefined;
  #reschedule: (() => void) | undefined;

  constructor(
    environment: WebEnvironment,
    private readonly storage: Storage = window.localStorage,
    manager?: OidcUserManager,
  ) {
    const client = `${environment.VITE_OIDC_AUTHORITY}:${environment.VITE_OIDC_CLIENT_ID}`;
    this.#activityKey = `careeros.activity.${client}`;
    this.#userKey = `careeros.user.user:${client}`;
    this.#manager =
      manager ?? new UserManager(oidcSettings(environment, storage));
  }

  #synchronize<T>(action: () => Promise<T>): Promise<T> {
    const operation = this.#pending.then(() => {
      const locks = (globalThis.navigator as Partial<Navigator> | undefined)
        ?.locks;
      return locks ? locks.request(this.#activityKey, action) : action();
    });
    this.#pending = operation.catch(() => undefined);
    return operation;
  }

  #readActivity(): Activity | null {
    const raw = this.storage.getItem(this.#activityKey);
    if (raw === null || raw === "expired") return null;
    try {
      const value: unknown = JSON.parse(raw);
      if (
        value &&
        typeof value === "object" &&
        "subject" in value &&
        typeof value.subject === "string" &&
        "lastUse" in value &&
        typeof value.lastUse === "number" &&
        Number.isFinite(value.lastUse)
      )
        return {
          subject: value.subject,
          lastUse: value.lastUse,
        };
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    return null;
  }

  #writeActivity(activity: Activity): void {
    this.storage.setItem(this.#activityKey, JSON.stringify(activity));
    this.#reschedule?.();
  }

  async #clear(requiresSignIn = false): Promise<null> {
    if (requiresSignIn) this.storage.setItem(this.#activityKey, "expired");
    else this.storage.removeItem(this.#activityKey);
    this.#reschedule?.();
    await this.#manager.removeUser();
    return null;
  }

  async #usableUser(active: boolean): Promise<User | null> {
    const user = await this.#manager.getUser();
    if (user === null) return null;
    const activity = this.#readActivity();
    const now = Date.now();
    if (
      activity?.subject !== user.profile.sub ||
      now - activity.lastUse >= inactivityMs
    )
      return this.#clear(true);
    if (!active) return user;

    let current = user;
    if (user.expired) {
      if (!user.refresh_token) return this.#clear(true);
      try {
        const renewed = await this.#manager.signinSilent();
        if (
          renewed === null ||
          renewed.expired ||
          renewed.profile.sub !== activity.subject
        ) {
          return await this.#clear(true);
        }
        current = renewed;
      } catch (error) {
        if (
          !(error instanceof ErrorResponse) ||
          error.error === null ||
          !renewalDenied.has(error.error)
        )
          throw error;
        const latest = await this.#manager.getUser();
        if (
          !latest ||
          latest.expired ||
          latest.profile.sub !== activity.subject ||
          latest.refresh_token === user.refresh_token
        )
          return this.#clear(true);
        current = latest;
      }
    }
    this.#writeActivity({
      subject: current.profile.sub,
      lastUse: now,
    });
    return current;
  }

  restore(active = false): Promise<AuthenticatedSession | null> {
    if (active && this.#activeRequest) return this.#activeRequest;
    const operation = this.#synchronize(async () => {
      const user = await this.#usableUser(active);
      return user === null ? null : toSession(user);
    });
    if (active) {
      this.#activeRequest = operation;
      const completed = () => {
        this.#activeRequest = undefined;
      };
      void operation.then(completed, completed);
    }
    return operation;
  }

  getAccessToken(): Promise<string | null> {
    return this.#synchronize(async () => {
      const user = await this.#usableUser(false);
      if (user === null || user.expired || user.access_token.length === 0)
        return null;
      return user.access_token;
    });
  }

  async beginSignIn(returnTo: string): Promise<void> {
    await this.#manager.signinRedirect({
      state: { returnTo: safeReturnTo(returnTo) },
      ...(this.storage.getItem(this.#activityKey) === "expired"
        ? { prompt: "login" }
        : {}),
    });
  }

  completeSignIn(): Promise<CompletedSignIn> {
    return this.#synchronize(async () => {
      const user = await this.#manager.signinRedirectCallback();
      const now = Date.now();
      this.#writeActivity({
        subject: user.profile.sub,
        lastUse: now,
      });
      const returnTo = isSignInState(user.state)
        ? safeReturnTo(user.state.returnTo)
        : "/app";
      return { session: toSession(user), returnTo };
    });
  }

  signOut(): Promise<void> {
    return this.#synchronize(async () => {
      const user = await this.#manager.getUser();
      await this.#clear();
      if (user !== null)
        await this.#manager.signoutRedirect(
          user.id_token === undefined ? {} : { id_token_hint: user.id_token },
        );
    });
  }

  onSessionChanged(listener: SessionListener): () => void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const scheduleExpiry = () => {
      clearTimeout(timer);
      const activity = this.#readActivity();
      if (activity === null) return;
      const remaining = activity.lastUse + inactivityMs - Date.now();
      if (remaining > 0) timer = setTimeout(listener, remaining);
    };
    const changed = () => {
      scheduleExpiry();
      listener();
    };
    const foreground = () => {
      if (document.visibilityState !== "visible") return;
      void this.restore(true).then((session) => {
        if (session === null) changed();
      }, listener);
    };
    const interaction = (event: Event) => {
      if (event.isTrusted) foreground();
    };
    const storageChanged = (event: StorageEvent) => {
      if (
        event.key === this.#activityKey &&
        event.newValue !== null &&
        event.newValue !== "expired"
      )
        scheduleExpiry();
      else if (
        event.key === this.#activityKey ||
        event.key === this.#userKey ||
        event.key === null
      )
        changed();
    };
    this.#manager.events.addUserLoaded(changed);
    this.#manager.events.addUserUnloaded(changed);
    window.addEventListener("storage", storageChanged);
    window.addEventListener("pointerdown", interaction, true);
    window.addEventListener("keydown", interaction, true);
    document.addEventListener("visibilitychange", foreground);
    window.addEventListener("popstate", interaction);
    this.#reschedule = scheduleExpiry;
    scheduleExpiry();
    return () => {
      if (this.#reschedule === scheduleExpiry) this.#reschedule = undefined;
      clearTimeout(timer);
      this.#manager.events.removeUserLoaded(changed);
      this.#manager.events.removeUserUnloaded(changed);
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("pointerdown", interaction, true);
      window.removeEventListener("keydown", interaction, true);
      document.removeEventListener("visibilitychange", foreground);
      window.removeEventListener("popstate", interaction);
    };
  }
}
