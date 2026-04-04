# TenderLedger — Smart Contract System

A production-grade, Hedera-compatible decentralised tendering platform with:

- Soulbound role NFTs (RBAC)
- Sealed-bid commit-reveal protocol
- On-chain escrow & slashing
- Multi-criteria weighted scoring
- Full audit log + JSON `reviewLog()` for NestJS backend

---

## Contract Architecture

```
contracts/
├── contracts/
│   ├── access/
│   │   ├── BaseRoleNFT.sol
│   │   └── RoleNFTs.sol
│   ├── core/
│   │   ├── TenderFactory.sol
│   │   └── TenderInstance.sol
│   ├── interfaces/
│   │   ├── IRoleNFT.sol
│   │   └── ITenderInstance.sol
│   ├── libraries/
│   │   └── TenderLib.sol
│   └── tokens/
│       └── WinningNFT.sol
├── deployments/
│   ├──
├── scripts/
│   ├── deploy.ts
│   ├── hashscanVerify.ts
└───└── verify.ts
```

---

## Role Model

| NFT        | Who holds it          | What it gates                               |
| ---------- | --------------------- | ------------------------------------------- |
| GovNFT     | Protocol governance   | Owns Factory; can update role contracts     |
| AdminNFT   | Tender administrators | Create tenders, advance lifecycle, finalise |
| AuditorNFT | Auditors / watchdogs  | Read-only; reserved for UI gating           |
| BidderNFT  | KYC-verified vendors  | Register profile, submit bids, reveal       |

All role tokens are **soulbound** (non-transferable). One token per address.

---

## Tender Lifecycle

```
DRAFT ──openTender()──▶ OPEN ──closeTender()──▶ CLOSED
CLOSED ──startEvaluation()──▶ REVEAL_PHASE
REVEAL_PHASE ──finaliseTender() [Factory]──▶ EVALUATING ──▶ AWARDED
Any state ──cancelTender()──▶ CANCELLED
```

---

## Commit-Reveal Protocol

```
Commit phase (OPEN):
  commitment = keccak256(abi.encodePacked(bidValue, nonce, msg.sender))
  bidder calls submitCommit(commitment) payable  ← escrow locked

Reveal phase (REVEAL_PHASE):
  bidder calls revealBid(value, nonce, technicalScore, deliveryDays)
  contract re-derives hash and compares ← mismatch = INVALID + slash
```

---

## Scoring Formula

```
financialScore  = (maxBudget − bidValue) × 100 / maxBudget       (0-100)
deliveryScore   = (maxDeliveryDays − deliveryDays) × 100 / maxDeliveryDays (0-100)
technicalScore  = bidder-supplied (0-100), validated on-chain

finalScore = (tech × techWeight + fin × finWeight + del × delWeight) / 100
```

Weights must sum to exactly **100** — enforced in constructor.

---

## Escrow & Slashing

- `MIN_DEPOSIT = 0.01 ether` required with every commitment.
- Losers are refunded after `finalise()`.
- Non-revealers are slashed **10%** (`SLASH_BPS = 1000`) of deposit; remainder returned.
- Winner's deposit is retained as a performance guarantee.

---

## `reviewLog()` — Backend Integration

Returns a JSON string consumed by the NestJS backend after each state transition:

```json
{
  "tenderId": "1",
  "tenderAddress": "0x...",
  "title": "Highway Bridge Renovation",
  "status": "AWARDED",
  "winner": "0x...",
  "winningNFTId": "1",
  "bids": [
    {
      "bidder": "0x...",
      "status": 1,
      "value": "40000000000000000000",
      "techScore": 80,
      "delivDays": 120,
      "finalScore": 72,
      "rank": 1
    }
  ],
  "ranking": [{ "rank": 1, "bidder": "0x...", "score": 72, "value": "40..." }],
  "auditLog": [{ "event": "TenderCreated", "details": "...", "ts": 1234567890 }]
}
```

---

## Quick Start

```bash
pnpm install
cp .env.example .env
# fill in PRIVATE_KEY

# Compile, Deploy, Verify smart contract
pnpm run smartcontract:testnet

```

---

## Hedera Compatibility Notes

- Contracts target the **Hedera EVM** via the [JSON-RPC Relay](https://docs.hedera.com/hedera/core-concepts/smart-contracts/json-rpc-relay).
- Native HBAR acts identically to ETH in the EVM context.
- For HTS (Hedera Token Service) integration, replace `WinningNFT` with an HTS NFT created via the `0x167` precompile.
- `chainId` for testnet is **296**, mainnet **295**.

---
