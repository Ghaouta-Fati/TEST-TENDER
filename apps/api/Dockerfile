FROM node:24-alpine AS builder
WORKDIR /app

RUN apk add --no-cache libc6-compat openssl
# Enable pnpm
RUN corepack enable pnpm

# Copy everything into the container
COPY . .

# Install dependencies across the whole workspace
RUN pnpm install --frozen-lockfile

RUN npx prisma generate --schema=./packages/database/prisma/schema.prisma


# Generate Prisma Client
#RUN pnpm --filter @repo/database db:generate

# Build the NestJS API
RUN pnpm --filter api build

# --- Runner Stage ---
FROM node:24-alpine AS runner
WORKDIR /app

RUN corepack enable pnpm

# Copy the built workspace from the builder stage
COPY --from=builder /app /app

EXPOSE 3001

# Start the NestJS application
CMD ["pnpm", "--filter", "api", "run", "start:prod"]