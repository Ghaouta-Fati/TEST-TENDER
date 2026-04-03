# TenderLedger

TenderLedger brings transparency and integrity to public and private procurement by combining Hedera's high-throughput consensus layer with IPFS-based document storage and a commit-reveal bidding protocol. Every tender, bid, and award is cryptographically verifiable and tamper-proof.

---

## Table of Contents

- [TenderLedger](#tenderledger)
  - [Table of Contents](#table-of-contents)
  - [Overview](#overview)
    - [The Problem](#the-problem)
    - [Key Features](#key-features)
  - [Architecture](#architecture)
    - [Stack](#stack)
  - [Prerequisites](#prerequisites)
  - [Environment Variables](#environment-variables)
  - [Getting Started](#getting-started)
    - [Option 1 — Local Development](#option-1--local-development)
    - [Option 2 — Docker (Recommended for Demo)](#option-2--docker-recommended-for-demo)
  - [Available Scripts](#available-scripts)
    - [Testing, Security \& Code Quality](#testing-security--code-quality)
  - [Project Structure](#project-structure)
  - [Hedera \& IPFS Integration](#hedera--ipfs-integration)
  - [Architecture Diagrams](#architecture-diagrams)
  - [Resources](#resources)

---

## Overview

### The Problem

Traditional procurement systems suffer from bid tampering, opaque evaluation, and a lack of auditability. TenderLedger solves this by anchoring every critical event on the Hedera Network.

### Key Features

| Feature                     | Description                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Commit-Reveal Bidding**   | Bids are submitted as cryptographic hashes and only revealed after the deadline, preventing front-running and collusion |
| **Immutable Audit Trail**   | Every action is logged to the Hedera Consensus Service (HCS), providing a public, verifiable event log                  |
| **NFT-Based Certification** | Winning vendors receive a soulbound NFT minted via the Hedera Token Service (HTS) as proof of award                     |
| **Decentralized Storage**   | Tender documents and bid attachments are pinned to IPFS via Pinata, keeping heavy data off-chain                        |

## Architecture

```
User → Next.js Frontend (Port 3000)
             ↓
       NestJS API (Port 3001)
             ↓
   ┌─────────┴──────────┐
   ↓                    ↓
PostgreSQL           IPFS (Pinata)
(via Prisma)              ↓
   ↓                    ↓
        Hedera Network
   (HCS · HTS · Smart Contracts)
```

### Stack

| Layer           | Technology                                           |
| --------------- | ---------------------------------------------------- |
| Frontend        | Next.js 16 (App Router), Tailwind CSS v4, TypeScript |
| Backend         | NestJS 11, domain-driven architecture                |
| Database        | PostgreSQL via Prisma ORM (`@repo/database`)         |
| Blockchain      | Hedera SDK (`@hashgraph/sdk`), Solidity              |
| Storage         | IPFS via Pinata (`@repo/ipfs`)                       |
| Package Manager | pnpm workspaces (Node.js 24 LTS)                     |

---

## Prerequisites

- **Node.js** v24.x LTS
- **pnpm** v10.x — enable with `corepack enable`
- **Docker & Docker Compose** — for containerized local development
- **Hedera Testnet Account** — obtain credentials at [portal.hedera.com](https://portal.hedera.com)
- **Pinata Account** — obtain a JWT and gateway URL at [pinata.cloud](https://pinata.cloud)

---

## Environment Variables

Copy the example file and populate it with your credentials:

```bash
cp .env.example .env
```

| Variable              | Description                          | Example                                                             |
| --------------------- | ------------------------------------ | ------------------------------------------------------------------- |
| `DATABASE_URL`        | PostgreSQL connection string         | `postgresql://hedera_user:hedera_password@localhost:5432/hedera_db` |
| `HEDERA_OPERATOR_ID`  | Hedera Testnet account ID            | `0.0.xxxxxx`                                                        |
| `HEDERA_OPERATOR_KEY` | Hedera Testnet private key           | `302e020100300706052b...`                                           |
| `PINATA_JWT`          | Pinata API JWT token                 | `eyJhbGciOiJIUzI1NiIs...`                                           |
| `PINATA_GATEWAY`      | Pinata dedicated gateway URL         | `your-gateway.mypinata.cloud`                                       |
| `NEXT_PUBLIC_API_URL` | Public API base URL for the frontend | `http://localhost:3001`                                             |
| `PORT`                | API server port                      | `3001`                                                              |

---

## Getting Started

### Option 1 — Local Development

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. Generate the Prisma client and push the schema to your local database
pnpm --filter @repo/database db:generate
pnpm --filter @repo/database db:push

# 3. Start the full stack with hot reload
pnpm dev
```

| Service      | URL                            |
| ------------ | ------------------------------ |
| Web App      | http://localhost:3000          |
| API          | http://localhost:3001          |
| Swagger Docs | http://localhost:3001/api/docs |

### Option 2 — Docker (Recommended for Demo)

Spins up PostgreSQL, the NestJS API, and the Next.js frontend in one command:

```bash
docker-compose up --build
```

```bash
# Run in the background
docker-compose up -d

# Tail logs
docker-compose logs -f

# Stop all services
docker-compose down

# Stop and wipe the database volume
docker-compose down -v
```

## Available Scripts

### Testing, Security & Code Quality

We strictly enforce quality control, formatting rules, and TDD across the monorepo to meet the challenge's **Engineering Practices** criteria.

Run from the monorepo root:

```bash
pnpm dev              # Start all apps in parallel with hot reload
pnpm build            # Build all apps and packages
pnpm start            # Start all apps in production mode
pnpm test             # Run all unit and integration tests
pnpm lint             # Lint all packages with ESLint
pnpm lint:fix         # Lint and auto-fix
pnpm format           # Format all files with Prettier
pnpm format:check     # Check formatting without writing (used in CI)
pnpm security:audit   # Audit dependencies for known vulnerabilities
pnpm security:outdated # List outdated dependencies
```

> All quality checks (lint, format, test) are enforced automatically on every push and pull request via GitHub Actions.

---

## Project Structure

```
TenderLedger/
├── apps/
│   ├── api/                        # NestJS Backend (Port 3001)
│   │   ├── src/
│   │   │   ├── auth/               # Wallet-based authentication (Sign-In with Hedera)
│   │   │   ├── hedera/             # Hedera SDK service (HCS + HTS)
│   │   │   ├── ipfs/               # IPFS NestJS service wrapper
│   │   │   ├── common/             # Guards, decorators, filters, interceptors
│   │   │   ├── prisma/             # PrismaService module
│   │   │   └── main.ts             # Application entry point
│   │   └── Dockerfile
│   └── web/                        # Next.js Frontend (Port 3000)
│       ├── src/app/                # App Router pages and layouts
│       ├── public/                 # Static assets
│       └── Dockerfile
├── packages/
│   ├── contracts/                  # Solidity smart contracts (Hardhat)
│   ├── database/                   # Prisma schema & generated client (@repo/database)
│   │   └── prisma/schema.prisma    # Full domain model (13 models, 6 enums)
│   ├── ipfs/                       # Pinata IPFS service (@repo/ipfs)
│   └── types/                      # Shared TypeScript interfaces & DTOs (@repo/types)
├── docs/
│   └── puml/                       # PlantUML architecture diagrams
├── .github/
│   └── workflows/
│       └── quality.yml             # CI/CD pipeline
├── docker-compose.yml
├── pnpm-workspace.yaml
└── package.json
```

---

## Hedera & IPFS Integration

TenderLedger follows a clear data flow to ensure immutability and cost-efficiency:

1. **Document Upload** — Tender documents and bid attachments are uploaded to IPFS via Pinata. Only the resulting CID is stored on-chain.
2. **Topic Creation** — When a tender is published, the API creates an HCS topic tied to that tender. All subsequent events are submitted as messages to this topic.
3. **Bid Commitment** — Vendors submit `SHA-256(revealedValue + nonce)` as their commit hash. The commitment is posted to the HCS topic, creating an immutable timestamp.
4. **Bid Reveal** — After the bid deadline, vendors reveal their plaintext value and nonce. The contract verifies the hash and ranks bids.
5. **Winner Award** — The winning vendor's wallet receives a soulbound NFT minted via the Hedera Token Service, serving as a verifiable certificate of award.
6. **Public Audit** — Anyone can query the HCS topic via a Hedera Mirror Node to retrieve the complete, ordered event log for any tender.

---

## Architecture Diagrams

Detailed PlantUML diagrams are located in `docs/puml/`:

| Diagram                     | Description                                               |
| --------------------------- | --------------------------------------------------------- |
| `architecture.puml`         | System context — users, services, and external systems    |
| `CoreEntities.puml`         | Full domain model and entity relationships                |
| `createtender.puml`         | Tender creation sequence (frontend → API → IPFS → Hedera) |
| `placebid.puml`             | Commit-phase bid submission flow                          |
| `closetender.puml`          | Tender closing and escrow refund flow                     |
| `SequenceDiagramHSCS.puml`  | End-to-end Hedera Consensus Service interaction           |
| `SmartContractLayer.puml`   | Smart contract component architecture                     |
| `securityarchitecture.puml` | Authentication, authorization, and data protection model  |
| `tech.puml`                 | Technology stack overview                                 |

---

## Resources

- [Hedera Developer Portal](https://portal.hedera.com)
- [Hedera Documentation](https://docs.hedera.com)
- [Testnet Faucet](https://portal.hedera.com/testnet)
- [HashScan — Testnet Explorer](https://hashscan.io/testnet)
- [Pinata IPFS](https://pinata.cloud)

---

_Built for the Hedera Accelerator Challenge — Open Track · Team 2_
