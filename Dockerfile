FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN VITE_LOAD_RUNTIME_CONFIG=true npm run build

FROM nginx:1.31.10
RUN apt-get update && apt-get install -y --no-install-recommends jq \
    && rm -rf /var/lib/apt/lists/*
ENV NGINX_ENVSUBST_FILTER=^CAREEROS_NGINX_ \
    CAREEROS_NGINX_IDENTITY_UPSTREAM=http://127.0.0.1:8110 \
    CAREEROS_NGINX_PROFILE_UPSTREAM=http://127.0.0.1:8111 \
    CAREEROS_NGINX_JOB_UPSTREAM=http://127.0.0.1:8112 \
    CAREEROS_NGINX_MATCHING_UPSTREAM=http://127.0.0.1:8113 \
    CAREEROS_NGINX_RESUME_UPSTREAM=http://127.0.0.1:8114 \
    CAREEROS_NGINX_ATS_UPSTREAM=http://127.0.0.1:8115 \
    CAREEROS_NGINX_APPLICATION_UPSTREAM=http://127.0.0.1:8116 \
    CAREEROS_NGINX_COMMUNICATION_UPSTREAM=http://127.0.0.1:8117 \
    CAREEROS_NGINX_ANALYTICS_UPSTREAM=http://127.0.0.1:8118 \
    CAREEROS_NGINX_AI_UPSTREAM=http://127.0.0.1:8119 \
    CAREEROS_NGINX_KEYCLOAK_UPSTREAM=http://keycloak:8080 \
    CAREEROS_NGINX_KEYCLOAK_HOST_HEADER=localhost:8081 \
    CAREEROS_NGINX_STORAGE_UPSTREAM=http://object-storage:8333
COPY --from=frontend /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --chmod=755 write-runtime-config.sh /docker-entrypoint.d/40-write-runtime-config.sh

