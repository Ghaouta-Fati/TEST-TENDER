/**
 * @file verify.ts
 * @description Verifies all TenderLedger contracts directly on HashScan
 *              by posting source files to HashScan's own Sourcify-compatible
 *              verification server (https://server-verify.hashscan.io).
 *
 * Why direct HTTP instead of hardhat-verify subtasks:
 *   - hardhat-verify v2 always routes through Etherscan's global v2 API first,
 *     which rejects Hedera's chainId 296 before the request reaches HashScan.
 *   - Posting directly to HashScan's server bypasses that routing entirely.
 *   - HashScan reads verification status from this same server, so contracts
 *     verified here show as verified on hashscan.io immediately.
 *
 * No extra hardhat plugin config needed — only the compiled artifacts that
 * Hardhat already generates are required.
 *
 * Prerequisites:
 *   pnpm add -D form-data node-fetch   (or just use native fetch in Node 18+)
 *
 * Add to package.json scripts:
 *   "verify:testnet": "hardhat run scripts/verify.ts --network hederaTestnet"
 *   "verify:mainnet": "hardhat run scripts/verify.ts --network hederaMainnet"
 */

import { network, artifacts } from 'hardhat';
import fs from 'fs';
import path from 'path';

// ─────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────

const HASHSCAN_VERIFY_URL = 'https://server-verify.hashscan.io';

const CHAIN_IDS: Record<string, number> = {
  hederaTestnet: 296,
  hederaMainnet: 295,
};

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
  addressKey: string; // key inside deployment JSON
  contractPath: string; // "contracts/path/File.sol"
  contractName: string; // bare contract name, e.g. "GovNFT"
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
        `Run "pnpm deploy:testnet" first.`,
    );
  }
  return JSON.parse(fs.readFileSync(latestPath, 'utf8')) as Record<
    string,
    string
  >;
}

// ─────────────────────────────────────────────
//  CONTRACT SPECS
// ─────────────────────────────────────────────

function buildSpecs(d: Record<string, string>): ContractSpec[] {
  const specs: ContractSpec[] = [];

  if (d.TenderLib) {
    specs.push({
      label: 'TenderLib',
      addressKey: 'TenderLib',
      contractPath: 'contracts/libraries/TenderLib.sol',
      contractName: 'TenderLib',
    });
  }

  specs.push(
    {
      label: 'GovNFT',
      addressKey: 'GovNFT',
      contractPath: 'contracts/access/RoleNFTs.sol',
      contractName: 'GovNFT',
    },
    {
      label: 'AdminNFT',
      addressKey: 'AdminNFT',
      contractPath: 'contracts/access/RoleNFTs.sol',
      contractName: 'AdminNFT',
    },
    {
      label: 'AuditorNFT',
      addressKey: 'AuditorNFT',
      contractPath: 'contracts/access/RoleNFTs.sol',
      contractName: 'AuditorNFT',
    },
    {
      label: 'BidderNFT',
      addressKey: 'BidderNFT',
      contractPath: 'contracts/access/RoleNFTs.sol',
      contractName: 'BidderNFT',
    },
    {
      label: 'TenderInstance (implementation)',
      addressKey: 'TenderImplementation',
      contractPath: 'contracts/core/TenderInstance.sol',
      contractName: 'TenderInstance',
    },
    {
      label: 'TenderFactory',
      addressKey: 'TenderFactory',
      contractPath: 'contracts/core/TenderFactory.sol',
      contractName: 'TenderFactory',
    },
    {
      label: 'WinningNFT',
      addressKey: 'WinningNFT',
      contractPath: 'contracts/tokens/WinningNFT.sol',
      contractName: 'WinningNFT',
    },
  );

  return specs;
}

// ─────────────────────────────────────────────
//  BUILD-INFO READER
//
//  Hardhat writes one large build-info JSON per compilation run into
//  artifacts/build-info/.  It contains the full solc standard-JSON input
//  (sources + settings) and the full compiler output.
//
//  Sourcify needs:
//    1. metadata.json  — the per-contract compiler metadata embedded in the
//                        build-info under output.contracts[file][name].metadata
//    2. all source files referenced by that metadata
// ─────────────────────────────────────────────

interface BuildInfo {
  solcVersion: string;
  input: {
    language: string;
    sources: Record<string, { content: string }>;
    settings: Record<string, unknown>;
  };
  output: {
    contracts: Record<
      string,
      Record<
        string,
        {
          metadata: string; // stringified JSON
        }
      >
    >;
  };
}

function findBuildInfo(contractPath: string, contractName: string): BuildInfo {
  const buildInfoDir = path.join(__dirname, '..', 'artifacts', 'build-info');

  if (!fs.existsSync(buildInfoDir)) {
    throw new Error(
      `artifacts/build-info not found. Run "pnpm compile" first.`,
    );
  }

  const files = fs.readdirSync(buildInfoDir).filter((f) => f.endsWith('.json'));
  if (files.length === 0) throw new Error('No build-info files found.');

  // Iterate newest first (most recent compile is what was deployed)
  const sorted = files
    .map((f) => ({
      name: f,
      mtime: fs.statSync(path.join(buildInfoDir, f)).mtime,
    }))
    .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

  for (const { name } of sorted) {
    const bi: BuildInfo = JSON.parse(
      fs.readFileSync(path.join(buildInfoDir, name), 'utf8'),
    );
    const contracts = bi.output?.contracts?.[contractPath];
    if (contracts?.[contractName]) return bi;
  }

  throw new Error(
    `Could not find ${contractPath}:${contractName} in any build-info file.`,
  );
}

// ─────────────────────────────────────────────
//  SOURCIFY MULTIPART PAYLOAD BUILDER
//
//  Sourcify's /verify endpoint accepts multipart/form-data with:
//    address  — contract address (checksummed)
//    chain    — chainId as string
//    files    — map of filename -> file content (metadata + all sources)
//
//  We build the boundary manually to avoid requiring the `form-data` package.
// ─────────────────────────────────────────────

function buildMultipart(
  address: string,
  chainId: number,
  files: Record<string, string>,
): { body: Buffer; contentType: string } {
  const boundary = `----HardhatVerify${Date.now()}`;
  const parts: Buffer[] = [];

  function addField(name: string, value: string) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="${name}"\r\n\r\n` +
          `${value}\r\n`,
      ),
    );
  }

  function addFile(filename: string, content: string) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="files"; filename="${filename}"\r\n` +
          `Content-Type: application/json\r\n\r\n` +
          `${content}\r\n`,
      ),
    );
  }

  addField('address', address);
  addField('chain', String(chainId));

  for (const [filename, content] of Object.entries(files)) {
    addFile(filename, content);
  }

  parts.push(Buffer.from(`--${boundary}--\r\n`));

  return {
    body: Buffer.concat(parts),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

// ─────────────────────────────────────────────
//  CHECK IF ALREADY VERIFIED
//  GET /check-by-addresses?addresses=0x...&chainIds=296
// ─────────────────────────────────────────────

async function isAlreadyVerified(
  address: string,
  chainId: number,
): Promise<boolean> {
  try {
    const url =
      `${HASHSCAN_VERIFY_URL}/check-by-addresses` +
      `?addresses=${address}&chainIds=${chainId}`;
    const res = await fetch(url);
    const data = (await res.json()) as Array<{ status?: string }>;
    const status = data?.[0]?.status ?? '';
    return status === 'perfect' || status === 'partial';
  } catch {
    return false; // treat network errors as "not verified" and try anyway
  }
}

// ─────────────────────────────────────────────
//  VERIFY ONE CONTRACT
// ─────────────────────────────────────────────

async function verifyOne(
  spec: ContractSpec,
  address: string,
  chainId: number,
): Promise<VerifyResult> {
  log(`\n  Verifying ${spec.label} ...`, c.yellow);
  log(`  Address  : ${address}`, c.grey);
  log(`  Contract : ${spec.contractPath}:${spec.contractName}`, c.grey);

  try {
    // -- Fast path: check if already verified --------------------------------
    if (await isAlreadyVerified(address, chainId)) {
      log(`  ${spec.label} already verified on HashScan.`, c.cyan);
      return { label: spec.label, address, status: 'already_verified' };
    }

    // -- Extract metadata and sources from build-info ------------------------
    const bi = findBuildInfo(spec.contractPath, spec.contractName);
    const metaStr =
      bi.output.contracts[spec.contractPath][spec.contractName].metadata;
    const metadata = JSON.parse(metaStr) as {
      sources: Record<string, { keccak256?: string }>;
    };

    // Collect all source files referenced by the metadata
    const files: Record<string, string> = {
      'metadata.json': metaStr,
    };

    for (const sourcePath of Object.keys(metadata.sources)) {
      const src = bi.input.sources[sourcePath];
      if (src?.content) {
        // Use only the filename as the key (Sourcify accepts both)
        files[sourcePath] = src.content;
      }
    }

    // -- POST to HashScan's verification server ------------------------------
    const { body, contentType } = buildMultipart(address, chainId, files);

    const res = await fetch(`${HASHSCAN_VERIFY_URL}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body,
    });

    const text = await res.text();
    let json: { result?: Array<{ status?: string; message?: string }> } = {};
    try {
      json = JSON.parse(text);
    } catch {
      /* keep empty object */
    }

    const resultStatus = json.result?.[0]?.status ?? '';
    const resultMsg = json.result?.[0]?.message ?? text;

    if (res.ok && (resultStatus === 'perfect' || resultStatus === 'partial')) {
      const level =
        resultStatus === 'perfect' ? 'perfect match' : 'partial match';
      log(`  ${spec.label} verified (${level}).`, c.green);
      return { label: spec.label, address, status: 'verified' };
    }

    // Server returned HTTP error or unexpected payload
    const errMsg = res.ok
      ? `Unexpected status "${resultStatus}": ${resultMsg}`
      : `HTTP ${res.status}: ${resultMsg}`;

    throw new Error(errMsg);
  } catch (err: unknown) {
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
    '|      TenderLedger -- HashScan Verification           |',
    c.bright + c.cyan,
  );
  log('+======================================================+', c.bright);
  log(`  Network  : ${network.name}`, c.blue);
  log(`  Server   : ${HASHSCAN_VERIFY_URL}`, c.blue);

  const chainId = CHAIN_IDS[network.name];
  if (!chainId) {
    throw new Error(
      `Unsupported network "${network.name}". ` +
        `Add it to CHAIN_IDS in verify.ts.`,
    );
  }
  log(`  Chain ID : ${chainId}`, c.blue);

  // -- Load deployment addresses --------------------------------------------
  section('Loading deployment addresses');

  const deployment = loadDeployment(network.name);
  log(`  Deployment date : ${deployment.deployedAt ?? 'unknown'}`, c.grey);
  log(`  Deployer        : ${deployment.deployer ?? 'unknown'}`, c.grey);

  // -- Build contract list --------------------------------------------------
  const specs = buildSpecs(deployment);
  const results: VerifyResult[] = [];
  log(`\n  Contracts to verify: ${specs.length}`, c.cyan);

  // -- Verify each contract -------------------------------------------------
  section('Verifying contracts on HashScan');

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

    const result = await verifyOne(spec, address, chainId);
    results.push(result);
  }

  // -- Summary --------------------------------------------------------------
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

  const base =
    network.name === 'hederaMainnet'
      ? 'https://hashscan.io/mainnet/contract'
      : 'https://hashscan.io/testnet/contract';

  log('');
  for (const r of results) {
    if (r.address !== '—') {
      log(`  ${r.label.padEnd(34)} ${base}/${r.address}`, c.grey);
    }
  }
  log('');
}

main().catch((err) => {
  log('\n  Verification script failed unexpectedly!', c.red + c.bright);
  console.error(err);
  process.exitCode = 1;
});
