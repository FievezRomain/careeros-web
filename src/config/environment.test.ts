import { describe, expect, it } from "vitest";

import { loadEnvironment, loadRuntimeEnvironment } from "./environment";

const validEnvironment = {
  VITE_OIDC_AUTHORITY: "https://identity.example.invalid/realms/careeros",
  VITE_OIDC_CLIENT_ID: "careeros-web",
  VITE_OIDC_REDIRECT_URI: "https://web.example.invalid/auth/callback",
  VITE_OIDC_POST_LOGOUT_REDIRECT_URI: "https://web.example.invalid/sign-in",
  VITE_PROFILE_API_BASE_URL: "https://profile.example.invalid",
};

describe("loadEnvironment", () => {
  it("accepts the public OIDC client configuration", () => {
    expect(loadEnvironment(validEnvironment)).toEqual(validEnvironment);
  });

  it("rejects missing or malformed configuration without echoing values", () => {
    expect(() =>
      loadEnvironment({
        ...validEnvironment,
        VITE_OIDC_AUTHORITY: "not-a-url",
      }),
    ).toThrow("Invalid web authentication configuration.");
  });
});

describe("loadRuntimeEnvironment", () => {
  const config = {
    VITE_OIDC_AUTHORITY: validEnvironment.VITE_OIDC_AUTHORITY,
    VITE_OIDC_CLIENT_ID: validEnvironment.VITE_OIDC_CLIENT_ID,
  };

  it.each(["http://localhost:3000", "https://web.example.invalid"])(
    "uses the browser origin %s for same-origin endpoints",
    (origin) => {
      expect(loadRuntimeEnvironment(config, origin)).toEqual({
        ...config,
        VITE_OIDC_REDIRECT_URI: `${origin}/auth/callback`,
        VITE_OIDC_POST_LOGOUT_REDIRECT_URI: `${origin}/sign-in`,
        VITE_PROFILE_API_BASE_URL: `${origin}/api/profile`,
      });
    },
  );

  it.each([null, {}, { ...config, VITE_OIDC_AUTHORITY: "file:///issuer" }])(
    "rejects missing or invalid runtime configuration",
    (config) => {
      expect(() =>
        loadRuntimeEnvironment(config, "https://web.example.invalid"),
      ).toThrow("Invalid web authentication configuration.");
    },
  );

  it("preserves explicit URLs supplied by the container", () => {
    expect(
      loadRuntimeEnvironment(validEnvironment, "http://localhost:3000"),
    ).toEqual(validEnvironment);
  });
});
