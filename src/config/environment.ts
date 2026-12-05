import { z } from "zod";

const environmentSchema = z.object({
  VITE_OIDC_AUTHORITY: z.url({ protocol: /^https?$/ }),
  VITE_OIDC_CLIENT_ID: z.string().trim().min(1),
  VITE_OIDC_REDIRECT_URI: z.url(),
  VITE_OIDC_POST_LOGOUT_REDIRECT_URI: z.url(),
  VITE_PROFILE_API_BASE_URL: z.url(),
  VITE_JOB_API_BASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  VITE_MATCHING_API_BASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  VITE_RESUME_API_BASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  VITE_ATS_API_BASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  VITE_APPLICATION_API_BASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  VITE_ANALYTICS_API_BASE_URL: z.url({ protocol: /^https?$/ }).optional(),
});

export type WebEnvironment = Readonly<z.infer<typeof environmentSchema>>;

const runtimeEnvironmentSchema = environmentSchema
  .pick({
    VITE_OIDC_AUTHORITY: true,
    VITE_OIDC_CLIENT_ID: true,
  })
  .extend({
    VITE_OIDC_REDIRECT_URI:
      environmentSchema.shape.VITE_OIDC_REDIRECT_URI.optional(),
    VITE_OIDC_POST_LOGOUT_REDIRECT_URI:
      environmentSchema.shape.VITE_OIDC_POST_LOGOUT_REDIRECT_URI.optional(),
    VITE_PROFILE_API_BASE_URL:
      environmentSchema.shape.VITE_PROFILE_API_BASE_URL.optional(),
  });

export function loadEnvironment(
  source: Record<string, unknown>,
): WebEnvironment {
  const result = environmentSchema.safeParse(source);
  if (!result.success) {
    throw new Error("Invalid web authentication configuration.");
  }
  return Object.freeze(result.data);
}

export function loadRuntimeEnvironment(
  source: unknown,
  origin: string,
): WebEnvironment {
  const result = runtimeEnvironmentSchema.safeParse(source);
  if (!result.success) {
    throw new Error("Invalid web authentication configuration.");
  }
  return loadEnvironment({
    ...result.data,
    VITE_OIDC_REDIRECT_URI:
      result.data.VITE_OIDC_REDIRECT_URI ??
      new URL("/auth/callback", origin).href,
    VITE_OIDC_POST_LOGOUT_REDIRECT_URI:
      result.data.VITE_OIDC_POST_LOGOUT_REDIRECT_URI ??
      new URL("/sign-in", origin).href,
    VITE_PROFILE_API_BASE_URL:
      result.data.VITE_PROFILE_API_BASE_URL ??
      new URL("/api/profile", origin).href,
  });
}
