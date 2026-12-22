# Morning Bean frontend: builds one of the Next.js apps (client, shop or admin).
#   docker build --build-arg APP=client -t morning-bean-client .
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/client/package.json apps/client/
COPY apps/shop/package.json apps/shop/
COPY apps/admin/package.json apps/admin/
COPY packages/ui/package.json packages/ui/
RUN npm ci

FROM deps AS build
ARG APP=client
# NEXT_PUBLIC_* values are baked in at build time (they run in the browser)
ARG NEXT_PUBLIC_API_URL=http://localhost:8080/api
ARG NEXT_PUBLIC_MENU_BASE_URL=http://localhost:3000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_MENU_BASE_URL=$NEXT_PUBLIC_MENU_BASE_URL \
    NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN npm run build -w @mb/$APP

FROM node:22-alpine
ARG APP=client
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 APP=$APP
WORKDIR /app
COPY --from=build /app /app
CMD ["sh", "-c", "npm run start -w @mb/$APP"]
