FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Vite bakes these in at build time; same-origin /api is proxied to the backend by nginx.
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_API_URL=/api/v1 VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
RUN npx vite build --outDir /app/dist --emptyOutDir

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
