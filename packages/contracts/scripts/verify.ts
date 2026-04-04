/**
 * @file verify.ts
 * @description Verifies all TenderLedger contracts on HashScan via Sourcify.
 *
 * Why Sourcify instead of the Etherscan-style API:
 *   - hardhat-verify v2 routes unknown chainIds through Etherscan's global v2
 *     API, which does not list Hedera (chainId 296 / 295).
 *   - Sourcify's public server natively supports Hedera and is the backend
 *     that HashScan reads verification status from.
 *
 * Prerequisites — update hardhat.config.ts:
 *
 *   import "@nomicfoundation/hardhat-verify";
 *
 *   // Add inside the HardhatUserConfig object:
 *   sourcify: {
 *     enabled: true,
 *     // Sourcify's public server knows about Hedera chainId 296 / 295.
 *     // No custom URL needed; HashScan pulls status from this server.
 *   },
 *
 *   // Remove (or comment out) the etherscan.customChains block for Hedera —
 *   // it causes the v2 API "chainid" error and is not needed for Sourcify.
 *
 * Add to package.json scripts:
 *   "verify:testnet": "hardhat run scripts/verify.ts --network hederaTestnet"
 *   "verify:mainnet": "hardhat run scripts/verify.ts --network hederaMainnet"
 *
 * The script reads addresses from deployments/<network>_latest.json produced
 * by deploy.ts, so run deploy.ts first.
 */

import { run, network } from 'hardhat';
import fs from 'fs';
import path from 'path';

// ─────────────────────────────────────────────
//  COLOURS
// ─────────────────────────────────────────────

const c = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  grey: '\x1b[90m',
};

function log(msg: string, color = c.reset) {
  console.log(color + msg + c.reset);
}

function section(title: string) {
  log(`\n${'─'.repeat(54)}`, c.grey);
  log(`  ${title}`, c.bright + c.cyan);
  log(`${'─'.repeat(54)}`, c.grey);
}

// ─────────────────────────────────────────────
//  TYPES
// ─────────────────────────────────────────────

interface ContractSpec {
  label: string; // shown in logs
  addressKey: string; // key inside the deployment JSON
  contract: string; // fully-qualified: "contracts/path/File.sol:Name"
  // Note: Sourcify does not need constructorArguments or library addresses.
  // It matches by source code and compiler metadata alone.
}

type VerifyStatus = 'verified' | 'already_verified' | 'skipped' | 'failed';

interface VerifyResult {
  label: string;
  address: string;
  status: VerifyStatus;
  error?: string;
}

// ─────────────────────────────────────────────
//  DEPLOYMENT LOADER
// ─────────────────────────────────────────────

function loadDeployment(networkName: string): Record<string, string> {
  const latestPath = path.join(
    __dirname,
    '..',
    'deployments',
    `${networkName}_latest.json`,
  );
  if (!fs.existsSync(latestPath)) {
    throw new Error(
      `No deployment file found at ${latestPath}.\n` +
        `Run "pnpm deploy:testnet" first to generate it.`,
    );
  }
  return JSON.parse(fs.readFileSync(latestPath, 'utf8')) as Record<
    string,
    string
  >;
}

// ─────────────────────────────────────────────
//  CONTRACT SPECS
//
//  Every spec includes a fully-qualified `contract` field.
//  This is required for the Role NFTs (GovNFT, AdminNFT, etc.) because they
//  all compile to identical bytecode — the verifier cannot auto-select the
//  correct one without being told explicitly which file and contract name to use.
//
//  TenderLib is listed only when present in the deployment JSON (i.e. when it
//  was deployed as a standalone library with public functions).  If you
//  reverted to internal-only functions it will be absent and safely skipped.
// ─────────────────────────────────────────────

function buildSpecs(d: Record<string, string>): ContractSpec[] {
  const specs: ContractSpec[] = [];

  if (d.TenderLib) {
    specs.push({
      label: 'TenderLib',
      addressKey: 'TenderLib',
      contract: 'contracts/libraries/TenderLib.sol:TenderLib',
    });
  }

  specs.push(
    {
      label: 'GovNFT',
      addressKey: 'GovNFT',
      contract: 'contracts/access/RoleNFTs.sol:GovNFT',
    },
    {
      label: 'AdminNFT',
      addressKey: 'AdminNFT',
      contract: 'contracts/access/RoleNFTs.sol:AdminNFT',
    },
    {
      label: 'AuditorNFT',
      addressKey: 'AuditorNFT',
      contract: 'contracts/access/RoleNFTs.sol:AuditorNFT',
    },
    {
      label: 'BidderNFT',
      addressKey: 'BidderNFT',
      contract: 'contracts/access/RoleNFTs.sol:BidderNFT',
    },
    {
      label: 'TenderInstance (implementation)',
      addressKey: 'TenderImplementation',
      contract: 'contracts/core/TenderInstance.sol:TenderInstance',
    },
    {
      label: 'TenderFactory',
      addressKey: 'TenderFactory',
      contract: 'contracts/core/TenderFactory.sol:TenderFactory',
    },
    {
      label: 'WinningNFT',
      addressKey: 'WinningNFT',
      contract: 'contracts/tokens/WinningNFT.sol:WinningNFT',
    },
  );

  return specs;
}

// ─────────────────────────────────────────────
//  VERIFY ONE CONTRACT
// ─────────────────────────────────────────────

// Sourcify returns a match level rather than a simple boolean.
// These strings cover both "already submitted" and "perfect/partial match"
// responses so re-running the script is always safe.
const ALREADY_VERIFIED_SIGNALS = [
  'already verified',
  'already been verified',
  'perfect match',
  'partial match',
  'contract source code already verified',
  'smart contract already verified',
];

function isAlreadyVerified(err: unknown): boolean {
  const msg = String(err).toLowerCase();
  return ALREADY_VERIFIED_SIGNALS.some((s) => msg.includes(s));
}

async function verifyOne(
  spec: ContractSpec,
  address: string,
): Promise<VerifyResult> {
  log(`\n  Verifying ${spec.label} ...`, c.yellow);
  log(`  Address  : ${address}`, c.grey);
  log(`  Contract : ${spec.contract}`, c.grey);

  try {
    // Use the Sourcify subtask directly.
    // "verify:sourcify" is the task registered by @nomicfoundation/hardhat-verify
    // that submits source code to Sourcify's public server.
    // It accepts only `address` and `contract` — no constructor args or libraries.
    await run('verify:sourcify', {
      address,
      contract: spec.contract,
    });

    log(`  ${spec.label} verified.`, c.green);
    return { label: spec.label, address, status: 'verified' };
  } catch (err: unknown) {
    if (isAlreadyVerified(err)) {
      log(`  ${spec.label} already verified — skipping.`, c.cyan);
      return { label: spec.label, address, status: 'already_verified' };
    }

    const msg = err instanceof Error ? err.message : String(err);
    log(`  ${spec.label} failed: ${msg}`, c.red);
    return { label: spec.label, address, status: 'failed', error: msg };
  }
}

// ─────────────────────────────────────────────
//  MAIN
// ─────────────────────────────────────────────

async function main() {
  log('\n+======================================================+', c.bright);
  log(
    '|         TenderLedger -- Contract Verification        |',
    c.bright + c.cyan,
  );
  log('+======================================================+', c.bright);
  log(`  Network  : ${network.name}`, c.blue);
  log(`  Verifier : Sourcify (https://sourcify.dev)`, c.blue);

  // -- Load deployment addresses -------------------------------------------
  section('Loading deployment addresses');

  const deployment = loadDeployment(network.name);
  log(`  Deployment date : ${deployment.deployedAt ?? 'unknown'}`, c.grey);
  log(`  Deployer        : ${deployment.deployer ?? 'unknown'}`, c.grey);

  // -- Build contract list -------------------------------------------------
  const specs = buildSpecs(deployment);
  const results: VerifyResult[] = [];
  log(`\n  Contracts to verify: ${specs.length}`, c.cyan);

  // -- Verify each contract ------------------------------------------------
  section('Verifying contracts');

  for (const spec of specs) {
    const address = deployment[spec.addressKey];

    if (!address) {
      log(
        `\n  Skipping ${spec.label} — not found in deployment file.`,
        c.yellow,
      );
      results.push({ label: spec.label, address: '—', status: 'skipped' });
      continue;
    }

    const result = await verifyOne(spec, address);
    results.push(result);
  }

  // -- Summary -------------------------------------------------------------
  section('Verification summary');

  const icons: Record<VerifyStatus, string> = {
    verified: c.green + '  VERIFIED',
    already_verified: c.cyan + '  ALREADY VERIFIED',
    skipped: c.yellow + '  SKIPPED',
    failed: c.red + '  FAILED',
  };

  let failCount = 0;
  log('');
  for (const r of results) {
    log(`  ${r.label.padEnd(34)} ${icons[r.status]}${c.reset}`);
    if (r.status === 'failed') {
      log(`    Reason: ${r.error}`, c.grey);
      failCount++;
    }
  }

  log('');
  if (failCount === 0) {
    log('  All contracts verified successfully.\n', c.bright + c.green);
  } else {
    log(`  ${failCount} contract(s) failed verification.\n`, c.bright + c.red);
    process.exitCode = 1;
  }

  // -- HashScan links -------------------------------------------------------
  section('HashScan links');

  const baseUrl =
    network.name === 'hederaMainnet'
      ? 'https://hashscan.io/mainnet/contract'
      : 'https://hashscan.io/testnet/contract';

  log('');
  for (const r of results) {
    if (r.address !== '—') {
      log(`  ${r.label.padEnd(34)} ${baseUrl}/${r.address}`, c.grey);
    }
  }
  log('');
}

main().catch((err) => {
  log('\n  Verification script failed unexpectedly!', c.red + c.bright);
  console.error(err);
  process.exitCode = 1;
});
