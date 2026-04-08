# TenderLedger API — NestJS + Ethers v6 + TypeChain

Production-ready NestJS backend for interacting with TenderLedger smart contracts deployed on Hedera. Built on top of TypeChain-generated contract bindings with full type safety, clean architecture, Swagger documentation, and unit tests.

---

## Table of contents

1. [Architecture overview](#architecture-overview)
2. [Folder tree](#folder-tree)
3. [Module map](#module-map)
4. [Installation](#installation)
5. [Environment variables](#environment-variables)
6. [Running the app](#running-the-app)
7. [API surface](#api-surface)
8. [Design principles](#design-principles)
9. [Testing](#testing)
10. [Extending](#extending)

---

## Architecture overview

The backend follows a strict layered architecture: HTTP controllers translate REST traffic into typed DTOs, services hold all business logic and orchestrate blockchain calls, mappers convert DTOs to TypeChain structs and back, and a single global blockchain layer owns the ethers provider, signer and contract registry. No feature module instantiates an `ethers.Provider` or `ethers.Wallet` directly.

The four NFT contracts (Admin, Auditor, Bidder, Gov) all conform to the same `BaseRoleNFT` interface, so a single polymorphic `NftService` handles them via a `role -> contract` resolver instead of four near-identical services. The same DRY principle applies to tender id resolution: `TenderService` is the only place that calls `TenderFactory.getTenderAddress`, and every other service that needs a `TenderInstance` injects `TenderService` and calls a private `resolveInstance(tenderId)` helper.

Errors are normalised at one place — `BlockchainService.sendTx` — which catches ethers `CALL_EXCEPTION`, `INSUFFICIENT_FUNDS`, `NONCE_EXPIRED` and `REPLACEMENT_UNDERPRICED` errors and rethrows them as `BadRequestException` or `InternalServerErrorException` so controllers never see raw ethers errors.

---

## Folder tree

```
apps/api/
├── .env.example
├── README.md
└── src/
    ├── app.module.ts
    ├── main.ts                                 (you provide)
    ├── contracts/                              (TypeChain output, you provide)
    │   ├── index.ts
    │   ├── common.ts
    │   ├── factories/...
    │   └── contracts/
    │       ├── access/
    │       │   ├── BaseRoleNFT.ts
    │       │   └── RoleNFTs.sol/{AdminNFT,AuditorNFT,BidderNFT,GovNFT}.ts
    │       └── core/
    │           ├── TenderFactory.ts
    │           └── TenderInstance.ts
    │
    ├── common/
    │   └── blockchain/
    │       └── bigint.utils.ts                 BigInt + date conversion helpers
    │
    └── modules/
        ├── blockchain/                         (Global) shared infrastructure
        │   ├── blockchain.module.ts
        │   ├── config/
        │   │   └── blockchain.config.ts        Loads RPC, signer, contract addresses
        │   └── services/
        │       ├── blockchain.service.ts       Singleton provider, signer, sendTx helper
        │       └── contract-registry.service.ts Lazy-cached typed TypeChain contracts
        │
        ├── tender/                             TenderFactory + TenderInstance roots
        │   ├── tender.module.ts
        │   ├── controllers/
        │   │   ├── tender.controller.ts
        │   │   └── tender.controller.spec.ts
        │   ├── services/
        │   │   └── tender.service.ts
        │   ├── dto/
        │   │   └── create-tender.dto.ts
        │   └── mappers/
        │       └── tender.mapper.ts
        │
        ├── bid/                                Bidder lifecycle (commit/reveal/withdraw)
        │   ├── bid.module.ts
        │   ├── controllers/
        │   │   ├── bid.controller.ts
        │   │   └── bid.controller.spec.ts
        │   ├── services/
        │   │   └── bid.service.ts
        │   ├── dto/
        │   │   └── bid.dto.ts
        │   └── mappers/
        │       └── bid.mapper.ts
        │
        ├── evaluation/                         Open / close / evaluate / finalise
        │   ├── evaluation.module.ts
        │   ├── controllers/
        │   │   ├── evaluation.controller.ts
        │   │   └── evaluation.controller.spec.ts
        │   ├── services/
        │   │   └── evaluation.service.ts
        │   ├── dto/
        │   │   └── evaluation.dto.ts
        │   └── mappers/
        │       └── evaluation.mapper.ts
        │
        ├── nft/                                Role NFTs (Admin/Auditor/Bidder/Gov)
        │   ├── nft.module.ts
        │   ├── controllers/
        │   │   ├── nft.controller.ts
        │   │   └── nft.controller.spec.ts
        │   ├── services/
        │   │   └── nft.service.ts
        │   └── dto/
        │       └── nft.dto.ts
        │
        └── audit/                              On-chain audit log + event listeners
            ├── audit.module.ts
            ├── controllers/
            │   ├── audit.controller.ts
            │   └── audit.controller.spec.ts
            ├── services/
            │   └── audit.service.ts
            └── mappers/
                └── audit.mapper.ts
```

---

## Module map

| Module                      | Responsibility                                                  | Depends on         |
| --------------------------- | --------------------------------------------------------------- | ------------------ |
| `BlockchainModule` (Global) | Provider, signer, contract registry, tx error normalisation     | `ConfigModule`     |
| `TenderModule`              | Tender creation, listing, pagination, details, cancel           | `BlockchainModule` |
| `BidModule`                 | Register bidder, submit commit, reveal, withdraw, read bids     | `TenderModule`     |
| `EvaluationModule`          | Open / close / start evaluation / finalise / ranking / winner   | `TenderModule`     |
| `NftModule`                 | Mint, revoke, hasRole, tokenOf, tokenURI, ownerOf, totalMinted  | `BlockchainModule` |
| `AuditModule`               | Read audit log, attach event listeners on factory and instances | `TenderModule`     |

---

## Installation

```bash
# from the monorepo root
cd apps/api
npm install
```

Required peer dependencies (install if missing):

```bash
npm install @nestjs/common @nestjs/core @nestjs/config @nestjs/swagger \
            class-validator class-transformer \
            ethers reflect-metadata rxjs

npm install -D @nestjs/testing jest ts-jest @types/jest typescript
```

The `src/contracts` folder must contain the TypeChain output generated from your Hardhat project. If your TypeChain output lives elsewhere, either update the import paths in the services or add a `tsconfig` path alias such as `@contracts/*`.

---

## Environment variables

Copy `.env.example` to `.env` and fill in the values:

```env
# Hedera RPC
HEDERA_RPC_URL=https://testnet.hashio.io/api
HEDERA_CHAIN_ID=296

# Operator wallet (the signer used by all backend tx)
OPERATOR_PRIVATE_KEY=0xyour_private_key_here

# Deployed contract addresses
TENDER_FACTORY_ADDRESS=0x...
ADMIN_NFT_ADDRESS=0x...
AUDITOR_NFT_ADDRESS=0x...
BIDDER_NFT_ADDRESS=0x...
GOV_NFT_ADDRESS=0x...

# Number of confirmations to wait per tx
TX_CONFIRMATIONS=1
```

`BlockchainService` validates these on startup and refuses to boot if `HEDERA_RPC_URL`, `OPERATOR_PRIVATE_KEY` or `TENDER_FACTORY_ADDRESS` is missing.

---

## Running the app

You need a `main.ts` bootstrap file (not generated here). A minimal version:

```ts
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('TenderLedger API')
    .setDescription('NestJS backend for TenderLedger smart contracts')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
```

Then:

```bash
npm run start:dev          # watch mode
npm run start              # production
```

Swagger UI is served at `http://localhost:3000/api/docs`.

---

## API surface

All endpoints are prefixed with `/api` and return `{ success: true, data: ... }`.

### Tenders — `/api/tenders`

| Method | Path                                | Description                          |
| ------ | ----------------------------------- | ------------------------------------ |
| `POST` | `/tenders`                          | Create a new tender on-chain         |
| `GET`  | `/tenders`                          | List all tender ids                  |
| `GET`  | `/tenders/paginated?offset=&limit=` | Paginate tender ids + addresses      |
| `GET`  | `/tenders/total`                    | Total number of tenders ever created |
| `GET`  | `/tenders/owner/:address`           | List tenders by owner address        |
| `GET`  | `/tenders/:tenderId`                | Full on-chain tender details         |
| `GET`  | `/tenders/:tenderId/address`        | Resolve clone address                |
| `POST` | `/tenders/:tenderId/finalise`       | Finalise via factory                 |
| `POST` | `/tenders/:tenderId/cancel`         | Cancel via clone instance            |

### Bids — `/api/tenders/:tenderId/bids`

| Method | Path               | Description                       |
| ------ | ------------------ | --------------------------------- |
| `POST` | `/register`        | Register a bidder profile         |
| `POST` | `/commit`          | Submit sealed commit + escrow     |
| `POST` | `/reveal`          | Reveal a previously committed bid |
| `POST` | `/withdraw`        | Withdraw a bid                    |
| `GET`  | `/`                | List all bids on the tender       |
| `GET`  | `/:bidder`         | Read a single bid                 |
| `GET`  | `/:bidder/profile` | Read a bidder profile             |

### Lifecycle — `/api/tenders/:tenderId/lifecycle`

| Method | Path                | Description                        |
| ------ | ------------------- | ---------------------------------- |
| `POST` | `/open`             | Open tender for bidding            |
| `POST` | `/close`            | Close commit phase                 |
| `POST` | `/start-evaluation` | Start evaluation phase             |
| `POST` | `/finalise`         | Finalise + mint Gov NFT            |
| `GET`  | `/status`           | Current numeric status             |
| `GET`  | `/ranking`          | Published ranking                  |
| `GET`  | `/winner`           | Winner info (address, bid, NFT id) |

### NFTs — `/api/nfts`

| Method | Path                        | Description                       |
| ------ | --------------------------- | --------------------------------- |
| `POST` | `/mint`                     | Mint a role NFT to an address     |
| `POST` | `/revoke`                   | Revoke a role NFT from an address |
| `GET`  | `/:role/has?account=`       | Check if address has the role     |
| `GET`  | `/:role/token-of?account=`  | Token id owned by address         |
| `GET`  | `/:role/token-uri/:tokenId` | Token metadata URI                |
| `GET`  | `/:role/owner-of/:tokenId`  | Owner of a token id               |
| `GET`  | `/:role/total-minted`       | Total minted for role             |

`role` is one of `admin`, `auditor`, `bidder`, `gov`.

### Audit — `/api/tenders/:tenderId/audit`

| Method | Path      | Description                                 |
| ------ | --------- | ------------------------------------------- |
| `GET`  | `/log`    | On-chain structured audit log               |
| `GET`  | `/review` | Freeform review log string                  |
| `POST` | `/listen` | Attach live event listeners to the instance |

Factory-level events (`TenderCreated`, `TenderFinalised`) are wired automatically at module bootstrap via `OnModuleInit`.

---

## Design principles

This codebase follows a small set of strict rules so it scales without rot:

**Single Responsibility.** Each service handles exactly one domain. `TenderService` does not know how to commit a bid; `BidService` does not know how to mint an NFT. Cross-domain logic always goes through an injected peer service.

**DRY.** Tender id to clone address resolution lives in exactly one place — `TenderService.getTenderAddress`. The four NFT contracts share one polymorphic `NftService` instead of four near-duplicates. Tx error handling lives in exactly one place — `BlockchainService.sendTx`.

**Method size.** Every backend method stays under 40 lines. If a method grows past that, it gets split into well-named private helpers (see `TenderService.createTender` → `findEvent`).

**Dependency Inversion.** Feature modules depend on the `BlockchainService` and `ContractRegistryService` abstractions, never on `ethers.JsonRpcProvider` or `ethers.Wallet` directly. The provider is instantiated exactly once, in `BlockchainService.onModuleInit`.

**No `any`.** Every contract call is typed via TypeChain. DTOs are class-validated. Mappers are pure functions that convert between DTO shapes and `TenderLib.*Struct` shapes.

**Controllers stay thin.** Controllers do three things: receive a DTO, call a service method, wrap the result in `{ success: true, data }`. No business logic, no error handling, no blockchain access.

**Swagger everywhere.** Every controller has `@ApiTags`, every endpoint has `@ApiOperation`, every DTO field has `@ApiProperty`. Swagger docs are auto-generated at `/api/docs`.

---

## Testing

Each controller ships with a `*.controller.spec.ts` that mocks the service layer using `jest.Mocked<T>`. Tests cover the success path, error propagation (`BadRequestException`, `NotFoundException`), and that the controller correctly forwards parameters.

Run them with:

```bash
npm test                              # all specs
npm test -- tender.controller         # one suite
npm test -- --coverage                # with coverage
```

The blockchain layer is intentionally not unit-tested in isolation — it is integration-tested by spinning up a Hedera local node or testnet and exercising the full stack. Add an `e2e` folder with `@nestjs/testing` + a sandboxed RPC for that.

---

## Extending

To add a new feature module:

1. Create `modules/<feature>/{controllers,services,dto,mappers}` following the existing layout.
2. Inject `ContractRegistryService` and `BlockchainService` (they are global — no need to import `BlockchainModule`).
3. If the feature operates on a `TenderInstance`, inject `TenderService` and use a private `resolveInstance(tenderId)` helper.
4. Wrap every contract call in `this.blockchain.sendTx(promise, label)` so errors are normalised and the receipt is logged.
5. Add the new module to `app.module.ts` `imports`.
6. Add a `*.controller.spec.ts` that mocks the service.

To add a new contract: regenerate TypeChain into `src/contracts`, then add a getter in `ContractRegistryService` that calls `<Contract>__factory.connect(address, this.blockchain.signer)` and caches the result.

---

## Constraints respected

- Smart contracts are never rewritten — only consumed via TypeChain bindings.
- No `any` anywhere in the codebase.
- No controller / service mixing.
- One ethers provider, one signer, lazy-cached contract instances.
- Every service method has NatSpec-style doc comments.
- Every service method awaits `tx.wait()` via `BlockchainService.sendTx`.
- Errors are caught at one place and rethrown as NestJS HTTP exceptions.
