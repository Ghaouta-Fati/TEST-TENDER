FROM node:24-alpine AS builder
WORKDIR /app

RUN apk add --no-cache libc6-compat openssl
# Enable pnpm
RUN corepack enable pnpm

# Copy everything into the container
COPY . .

# Install dependencies
RUN pnpm install --frozen-lockfile

RUN npx prisma generate --schema=./packages/database/prisma/schema.prisma


# Generate Prisma Client (in case Next.js uses shared types/database models)
#RUN pnpm --filter @repo/database db:generate

# Build the Next.js Frontend
RUN pnpm --filter web build

# --- Runner Stage ---
FROM node:24-alpine AS runner
WORKDIR /app

RUN corepack enable pnpm

# Copy the built workspace
COPY --from=builder /app /app

EXPOSE 3000

# Start the Next.js application
CMD ["pnpm", "--filter", "web", "run", "start"]