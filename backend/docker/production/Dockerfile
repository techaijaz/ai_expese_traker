FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY script ./script
COPY database ./database
COPY migrations ./migrations
EXPOSE 8080
# Create/upgrade the schema, then start. Migrations are idempotent (tracked in migrations_log).
CMD ["sh", "-c", "node script/db-migrate.js up && npm start"]
