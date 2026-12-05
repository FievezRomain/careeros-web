#!/bin/sh
set -eu

: "${CAREEROS_OIDC_ISSUER:?Set the browser-accessible OIDC issuer URL}"
: "${CAREEROS_WEB_OIDC_CLIENT_ID:?Set the public Web OIDC client ID}"

jq -n \
  --arg issuer "$CAREEROS_OIDC_ISSUER" \
  --arg client_id "$CAREEROS_WEB_OIDC_CLIENT_ID" \
  --arg redirect "${CAREEROS_WEB_OIDC_REDIRECT_URI:-}" \
  --arg logout_redirect "${CAREEROS_WEB_OIDC_POST_LOGOUT_REDIRECT_URI:-}" \
  --arg profile_url "${CAREEROS_WEB_PROFILE_API_BASE_URL:-}" \
  '{VITE_OIDC_AUTHORITY: $issuer, VITE_OIDC_CLIENT_ID: $client_id,
    VITE_OIDC_REDIRECT_URI: $redirect, VITE_OIDC_POST_LOGOUT_REDIRECT_URI: $logout_redirect,
    VITE_PROFILE_API_BASE_URL: $profile_url} | with_entries(select(.value != ""))' \
  > /usr/share/nginx/html/runtime-config.json
