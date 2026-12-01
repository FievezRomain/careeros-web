FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
ENV VITE_OIDC_AUTHORITY=http://localhost:8081/realms/careeros \
    VITE_OIDC_CLIENT_ID=careeros-local-web \
    VITE_OIDC_REDIRECT_URI=http://localhost:3000/auth/callback \
    VITE_OIDC_POST_LOGOUT_REDIRECT_URI=http://localhost:3000/sign-in \
    VITE_PROFILE_API_BASE_URL=http://localhost:3000/api/profile
RUN npm run build

FROM nginx:1.31.10
COPY --from=frontend /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

