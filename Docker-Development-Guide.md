# 📦 Tenderledger Project: Docker Development Guide

This project is a Monorepo containing a **NestJS API**, a **Next.js Web Frontend**, and a shared **Prisma Database Package**. We use **Docker Compose** to manage the entire stack.

## 🚀 Quick Start

To get the entire project running for the first time:

```bash
# 1. Clone and enter the directory
git clone <repo-url>
cd Tenderledger

# 2. Start the environment (Builds images and starts containers)
docker-compose up --build
```

---

## 🛠 Project Stack

- **Package Manager:** `pnpm` (Workspaces enabled)
- **API:** NestJS (Node 24-alpine) - Runs on `http://localhost:3001`
- **Frontend:** Next.js 16 (Turbopack) - Runs on `http://localhost:3000`
- **Database:** PostgreSQL 18 - Accessible on `localhost:5432`
- **ORM:** Prisma (Shared package in `packages/database`)

---

## 🐳 Docker Commands Reference

| Command                     | Action                                                          |
| :-------------------------- | :-------------------------------------------------------------- |
| `docker-compose up --build` | Build images and start all services (Use after code changes).   |
| `docker-compose up -d`      | Start services in the background (detached mode).               |
| `docker-compose logs -f`    | View real-time logs from all containers.                        |
| `docker-compose down`       | Stop and remove all containers.                                 |
| `docker-compose down -v`    | Stop containers AND **delete the database data** (Fresh start). |

---

## 🗄 Database Management (Prisma)

Because the database runs inside Docker, you must handle migrations and schema changes carefully.

### 1. Connecting to the Database

To view your data using a GUI (like DBeaver or TablePlus), use these credentials:

- **Host:** `localhost`
- **Port:** `5432`
- **User:** `hedera_user`
- **Password:** `hedera_password`
- **Database:** `hedera_db`

### 2. Updating the Schema

If you modify `packages/database/prisma/schema.prisma`:

1. Stop your containers: `docker-compose down`.
2. Rebuild the app: `docker-compose up --build`.

### 3. Pushing Changes (Migrations)

To sync your schema with the Docker database without creating formal migration files:

```bash
docker exec -it tenderledger-api npx prisma db push --schema=./packages/database/prisma/schema.prisma
```

---

## 💻 Development Workflow

### Making Code Changes

Docker creates a "snapshot" of your code during the build. If you make changes to your `.ts` or `.tsx` files:

1. Save your files.
2. Run `docker-compose up --build` to see the updates.
   _(Note: We currently use a static build. If we want Hot Reloading, we will update the volume mapping in `docker-compose.yml` later)._

### Adding Dependencies

If you add a new package (e.g., `pnpm add lodash`):

1. Add it to the relevant `package.json`.
2. Run `docker-compose up --build`. Docker will detect the change and run `pnpm install` automatically.

---

## ⚠️ Important Notes

- **`.env` Files:** Docker uses the environment variables defined in `docker-compose.yml`. Your local `.env` files are ignored by Docker to prevent "it works on my machine" bugs.
- **`localhost` vs `postgres`:**
  - Inside the code (API/Web), use `DATABASE_URL=postgresql://... @postgres:5432/...` (Postgres is the service name).
  - On your Windows/Mac machine (DBeaver), use `localhost:5432`.
- **Node Version:** We are locked to **Node 24 Alpine** for performance and stability.

---

## ❓ Troubleshooting

**Error: `sh: prisma: not found`**

- This usually means the system libraries (`libc6-compat`) are missing or `pnpm install` failed. Ensure you are using the latest `Dockerfile` provided in the setup.

**Error: `Address already in use`**

- You likely have a local Postgres or Node app running on port 5432, 3000, or 3001. Stop them before running Docker.

**Slow Builds?**

- Make sure you have a `.dockerignore` file containing `node_modules`. This prevents Docker from trying to upload hundreds of megabytes of local data to the container.
