# Hedera Accelerator Challenge: Tenderledger

Welcome to our team's submission for the **Hedera Accelerator Challenge**.
We have built a solution for **[Open Track: Tenderledger]**, leveraging the Hedera Network and IPFS. The project is structured as a highly scalable, domain-driven Monorepo designed for enterprise-grade deployment.

## 🏗 Architecture Map

Our application utilizes a modern, type-safe stack:

- **Frontend:** Next.js (App Router), Tailwind CSS, strict TypeScript.
- **Backend:** NestJS (Domain-driven architecture).
- **Database:** PostgreSQL managed via Prisma ORM.
- **Blockchain Core:** Hedera SDK (`@hashgraph/sdk`) & Solidity (Hardhat).
- **Decentralized Storage:** IPFS via Pinata (`pinata-web3`).
- **Package Manager:** `pnpm` workspaces (Node 24 LTS).

### Monorepo Structure

```text
hedera-accelerator/
├── apps/
│   ├── api/                # NestJS Backend API (Port 3001)
│   └── web/                # Next.js Frontend App (Port 3000)
├── packages/
│   ├── contracts/          # Smart Contracts & Hedera integration logic
│   ├── database/           # Shared Prisma Schema & Client (@repo/database)
│   ├── ipfs/               # Shared IPFS pinning logic via Pinata (@repo/ipfs)
│   └── types/              # Shared strict TypeScript interfaces/DTOs (@repo/types)
├── docs/
│   └── puml/                # Architecture Design & Data Flow & Components Diagrams (PlantUML)
├── .github/workflows/      # CI/CD Pipelines (Lint, Test, Format)
└── docker-compose.yml      # Local orchestration
```

## ⚙️ Prerequisites

- **Node.js**: v24.x LTS
- **pnpm**: v10.x (`corepack enable`)
- **Docker & Docker Compose**: For containerized database and full-stack execution
- **Hedera Testnet Account**: Portal credentials (Operator ID & Key)
- **Pinata Account**: API credentials for IPFS storage

## 🔐 Environment Variables

Create a `.env` file in the root directory:

```bash
cp .env.example .env
```

```env
# Database configuration
DATABASE_URL="postgresql://hedera_user:hedera_password@localhost:5432/hedera_db"

# Hedera Testnet Credentials
HEDERA_OPERATOR_ID="0.0.xxxxxx"
HEDERA_OPERATOR_KEY="302e020100300706052b8104000a04220420..."

# IPFS Pinata Credentials
PINATA_JWT="eyJhbGciOiJIUzI1NiIsInR..."
PINATA_GATEWAY="aquamarine-casual-porpoise-xxx.mypinata.cloud"

# Next.js Public Variables
NEXT_PUBLIC_API_URL="http://localhost:3001"
```

## 🚀 Setup & Installation

### Option 1: Local Development (Without Docker)

1. **Install all workspace dependencies:**

   ```bash
   pnpm install
   ```

2. **Database Setup (Requires a local Postgres instance running on 5432):**

   ```bash
   pnpm --filter @repo/database db:generate
   pnpm --filter @repo/database db:push
   ```

3. **Run the Full Stack (Frontend & Backend in parallel):**

   ```bash
   pnpm dev
   ```

   - **Web App**: `http://localhost:3000`
   - **API**: `http://localhost:3001`

### Option 2: Running via Docker (Production / Demo Mode)

To spin up the Postgres Database, NestJS Backend, and Next.js Frontend simultaneously without installing local dependencies:

```bash
docker-compose up --build
```

## 🧪 Testing, Security & Code Quality

We strictly enforce quality control, formatting rules, and TDD across the monorepo to meet the challenge's **Engineering Practices** criteria.

- **Linting:** `pnpm run lint` (ESLint)
- **Formatting:** `pnpm run format` (Prettier)
- **Unit/Integration Tests:** `pnpm run test` (Jest)
- **Security Audit:** `pnpm run security:audit` (Checks for vulnerable dependencies)
- **Update Dependencies:** `pnpm run security:update`

_Note: All code quality checks are automatically enforced via GitHub Actions on `push` and `pull_request`._

## 📂 Architecture Design & Data Flow & Components Diagrams (PlantUML)

To document our technical choices transparently, we maintain short, clear, and concise architecture diagrams in the `docs/puml/` directory. These include:

- **System Architecture Diagram**: Overall component interactions and data flow.
- **Data Flow Diagram**: Detailed flow of data from frontend to backend, IPFS, and Hedera.
- **Component Diagram**: Breakdown of NestJS modules, Next.js components, and shared packages.
- **Sequence Diagrams**: For critical user interactions (e.g., submitting a tender, minting an NFT).
- **Security Architecture Diagram**: Highlighting authentication, authorization, and data protection mechanisms.

## 🏆 Hedera & IPFS Integration Strategy

Our application combines the **Hedera Network** (for high-throughput, low-fee consensus and tokenization) with **IPFS** (for decentralized, heavy-data storage).

1. The frontend submits user data.
2. The NestJS backend utilizes `@repo/ipfs` to pin metadata (JSON/Images) to IPFS via Pinata.
3. The resulting IPFS CID (Content Identifier) is then anchored to the Hedera Testnet using `@hashgraph/sdk` via the Hedera Consensus Service (HCS) or minted as an NFT via the Hedera Token Service (HTS).

This ensures immutability, transparency, and cost-efficiency.

## Resources

- [Hedera Developer Portal](https://portal.hedera.com)
- [Hedera Documentation](https://docs.hedera.com)
- [Testnet Faucet](https://portal.hedera.com/testnet)
- [HashScan (Testnet)](https://hashscan.io/testnet)

---

_Built with ❤️ for the Hedera Accelerator Challenge - Open Track_
**Team 2**
