// /**
//  * @file deploy.ts
//  * @description Full deployment script for TenderLedger.
//  *
//  * Deployment order (respects constructor dependencies):
//  *   1. TenderLib      <- must be deployed first; its `public` JSON-builder
//  *                        functions require Hardhat library linking
//  *   2. GovNFT
//  *   3. AdminNFT
//  *   4. AuditorNFT
//  *   5. BidderNFT
//  *   6. TenderFactory  - linked to TenderLib, internally deploys:
//  *        - WinningNFT               (factory.winningNFT)
//  *        - TenderInstance impl      (factory.tenderImplementation)
//  *
//  * Post-deployment:
//  *   - Mints GovNFT  -> deployer
//  *   - Mints AdminNFT -> deployer  (so tenders can be created immediately)
//  *   - Writes addresses to deployments/<network>_<timestamp>.json
//  *   - Writes addresses to deployments/<network>_latest.json
//  *   - Writes CONTRACT_* variables to .env
//  */

// import { ethers, network } from 'hardhat';
// import fs from 'fs';
// import path from 'path';

// // ─────────────────────────────────────────────
// //  CONSOLE COLOURS
// // ─────────────────────────────────────────────

// const c = {
//   reset: '\x1b[0m',
//   bright: '\x1b[1m',
//   green: '\x1b[32m',
//   yellow: '\x1b[33m',
//   blue: '\x1b[34m',
//   red: '\x1b[31m',
//   cyan: '\x1b[36m',
//   grey: '\x1b[90m',
// };

// function log(msg: string, color = c.reset) {
//   console.log(color + msg + c.reset);
// }

// function section(title: string) {
//   log(`\n${'─'.repeat(54)}`, c.grey);
//   log(`  ${title}`, c.bright + c.cyan);
//   log(`${'─'.repeat(54)}`, c.grey);
// }

// // ─────────────────────────────────────────────
// //  FILE HELPERS
// // ─────────────────────────────────────────────

// type DeploymentRecord = Record<string, string>;

// /**
//  * Persist addresses to two JSON files:
//  *   deployments/<network>_<timestamp>.json   - permanent archive
//  *   deployments/<network>_latest.json        - always the most recent run
//  */
// function saveDeployment(
//   addresses: DeploymentRecord,
//   networkName: string,
// ): void {
//   const dir = path.join(__dirname, '..', 'deployments');
//   fs.mkdirSync(dir, { recursive: true });

//   const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
//   const archived = path.join(dir, `${networkName}_${timestamp}.json`);
//   const latest = path.join(dir, `${networkName}_latest.json`);

//   const payload = JSON.stringify(addresses, null, 2);
//   fs.writeFileSync(archived, payload, 'utf8');
//   fs.writeFileSync(latest, payload, 'utf8');

//   log(`  Archived  -> ${archived}`, c.grey);
//   log(`  Latest    -> ${latest}`, c.grey);
// }

// /**
//  * Merge CONTRACT_* variables into the .env file.
//  * Existing unrelated variables (private keys, RPC URLs) are preserved;
//  * contract variables are overwritten on every run.
//  */
// function updateEnv(updates: DeploymentRecord, envPath: string): void {
//   const content = fs.existsSync(envPath)
//     ? fs.readFileSync(envPath, 'utf8')
//     : '';
//   const lines = content.split('\n');
//   const envMap = new Map<string, string>();
//   const ordered: string[] = [];

//   for (const line of lines) {
//     const trimmed = line.trim();
//     if (!trimmed || trimmed.startsWith('#')) {
//       ordered.push(line);
//       continue;
//     }
//     const eqIdx = line.indexOf('=');
//     if (eqIdx === -1) {
//       ordered.push(line);
//       continue;
//     }
//     const key = line.slice(0, eqIdx).trim();
//     envMap.set(key, line);
//     ordered.push(key);
//   }

//   for (const [key, value] of Object.entries(updates)) {
//     envMap.set(key, `${key}=${value}`);
//     if (!ordered.includes(key)) ordered.push(key);
//   }

//   const newContent = ordered
//     .map((entry) =>
//       entry.startsWith('#') || entry.trim() === ''
//         ? entry
//         : (envMap.get(entry) ?? entry),
//     )
//     .join('\n');

//   fs.writeFileSync(
//     envPath,
//     newContent.endsWith('\n') ? newContent : newContent + '\n',
//     'utf8',
//   );
//   log(`  .env updated (${Object.keys(updates).length} variables)`, c.green);
// }

// // ─────────────────────────────────────────────
// //  DEPLOY HELPER
// // ─────────────────────────────────────────────

// /**
//  * Deploy a contract and wait for it to be mined.
//  *
//  * @param name      Hardhat contract name (must match the artifact)
//  * @param args      Constructor arguments
//  * @param libraries Optional map of fully-qualified library name -> deployed address.
//  *                  Required for any contract that calls a `public` library function.
//  *                  Key format: "contracts/path/Lib.sol:LibName"
//  */
// async function deploy(
//   name: string,
//   args: unknown[] = [],
//   libraries?: Record<string, string>,
// ): Promise<{ getAddress(): Promise<string>; [key: string]: unknown }> {
//   log(`\n  Deploying ${name} ...`, c.yellow);
//   const Factory = await ethers.getContractFactory(
//     name,
//     libraries ? { libraries } : undefined,
//   );
//   const contract = await Factory.deploy(...args, {
//     gasPrice: ethers.parseUnits('3000', 'gwei'),
//     gasLimit: 5_000_000,
//   });
//   await contract.waitForDeployment();
//   const addr = await contract.getAddress();
//   log(`  ${name} deployed -> ${addr}`, c.green);
//   return contract as unknown as {
//     getAddress(): Promise<string>;
//     [key: string]: unknown;
//   };
// }

// // ─────────────────────────────────────────────
// //  MAIN
// // ─────────────────────────────────────────────

// async function main() {
//   const [deployer] = await ethers.getSigners();
//   const chainId = (await ethers.provider.getNetwork()).chainId;
//   const balance = await deployer.provider.getBalance(deployer.address);

//   log('\n+======================================================+', c.bright);
//   log(
//     '|         TenderLedger -- Full Deployment              |',
//     c.bright + c.cyan,
//   );
//   log('+======================================================+', c.bright);
//   log(`  Network   : ${network.name} (chainId=${chainId})`, c.blue);
//   log(`  Deployer  : ${deployer.address}`, c.cyan);
//   log(`  Balance   : ${ethers.formatEther(balance)} ETH/HBAR`, c.cyan);

//   // -- 1. TenderLib  ----------------------------------------------------------
//   //  Promoting buildBidsJson / buildRankingJson / buildAuditJson to `public`
//   //  in TenderLib.sol makes Hardhat treat it as a deployable library.
//   //  It must be deployed before any contract that calls those functions,
//   //  and its address must be forwarded as a `libraries` link option.
//   section('1 / 6  --  TenderLib (deployable library)');

//   const tenderLib = await deploy('TenderLib');
//   const tenderLibAddr = await tenderLib.getAddress();

//   // Fully-qualified key -- Hardhat requires the "path:name" format for linking.
//   const libs = { 'contracts/libraries/TenderLib.sol:TenderLib': tenderLibAddr };

//   // -- 2. Role NFTs  ----------------------------------------------------------
//   section('2 / 6  --  Role NFTs');

//   const govNFT = await deploy('GovNFT');
//   const adminNFT = await deploy('AdminNFT');
//   const auditorNFT = await deploy('AuditorNFT');
//   const bidderNFT = await deploy('BidderNFT');

//   const govNFTAddr = await govNFT.getAddress();
//   const adminNFTAddr = await adminNFT.getAddress();
//   const auditorNFTAddr = await auditorNFT.getAddress();
//   const bidderNFTAddr = await bidderNFT.getAddress();

//   // -- 3. TenderFactory  ------------------------------------------------------
//   //  TenderFactory's constructor calls `new TenderInstance()`, and
//   //  TenderInstance calls TenderLib public functions -- so the factory artifact
//   //  carries unresolved TenderLib placeholders that must be filled in via `libs`.
//   section('3 / 6  --  TenderFactory (+ WinningNFT + TenderInstance impl)');

//   const factory = await deploy(
//     'TenderFactory',
//     [adminNFTAddr, bidderNFTAddr, auditorNFTAddr],
//     libs, // resolve TenderLib placeholders inside TenderFactory's bytecode
//   );

//   const factoryAddr = await factory.getAddress();
//   const winningNFTAddr = await (factory as any).winningNFT();
//   const tenderImplAddr = await (factory as any).tenderImplementation();

//   log(`  WinningNFT (internal)         -> ${winningNFTAddr}`, c.green);
//   log(`  TenderInstance implementation -> ${tenderImplAddr}`, c.green);

//   // -- 4. Seed deployer roles  ------------------------------------------------
//   section('4 / 6  --  Minting role tokens to deployer');

//   log('\n  Minting GovNFT ...', c.yellow);
//   await (await (govNFT as any).mint(deployer.address)).wait();
//   log(`  GovNFT  minted -> ${deployer.address}`, c.green);

//   log('  Minting AdminNFT ...', c.yellow);
//   await (await (adminNFT as any).mint(deployer.address)).wait();
//   log(`  AdminNFT minted -> ${deployer.address}`, c.green);

//   // -- 5. Persist addresses  --------------------------------------------------
//   section('5 / 6  --  Persisting addresses');

//   const deployedAt = new Date().toISOString();

//   const addresses: DeploymentRecord = {
//     TenderLib: tenderLibAddr,
//     GovNFT: govNFTAddr,
//     AdminNFT: adminNFTAddr,
//     AuditorNFT: auditorNFTAddr,
//     BidderNFT: bidderNFTAddr,
//     TenderFactory: factoryAddr,
//     WinningNFT: winningNFTAddr,
//     TenderImplementation: tenderImplAddr,
//     deployer: deployer.address,
//     network: network.name,
//     chainId: String(chainId),
//     deployedAt,
//   };

//   log('\n  Writing JSON deployment files ...', c.yellow);
//   saveDeployment(addresses, network.name);

//   log('\n  Writing contract addresses to .env ...', c.yellow);
//   const envPath = path.join(__dirname, '..', '.env');

//   updateEnv(
//     {
//       CONTRACT_NETWORK: network.name,
//       CONTRACT_CHAIN_ID: String(chainId),
//       CONTRACT_DEPLOYER: deployer.address,
//       CONTRACT_TENDER_LIB: tenderLibAddr,
//       CONTRACT_GOV_NFT: govNFTAddr,
//       CONTRACT_ADMIN_NFT: adminNFTAddr,
//       CONTRACT_AUDITOR_NFT: auditorNFTAddr,
//       CONTRACT_BIDDER_NFT: bidderNFTAddr,
//       CONTRACT_TENDER_FACTORY: factoryAddr,
//       CONTRACT_WINNING_NFT: winningNFTAddr,
//       CONTRACT_TENDER_IMPLEMENTATION: tenderImplAddr,
//       CONTRACT_DEPLOYED_AT: deployedAt,
//     },
//     envPath,
//   );

//   // -- 6. Summary  ------------------------------------------------------------
//   section('6 / 6  --  Deployment summary');

//   const meta = new Set(['deployer', 'network', 'chainId', 'deployedAt']);
//   log('', c.reset);
//   for (const [key, value] of Object.entries(addresses)) {
//     log(`  ${key.padEnd(26)} ${value}`, meta.has(key) ? c.grey : c.cyan);
//   }

//   log('\n  Deployment complete.\n', c.bright + c.green);
// }

// main().catch((err) => {
//   log('\n  Deployment failed!', c.red + c.bright);
//   console.error(err);
//   process.exitCode = 1;
// });

/**
 * @file deploy.ts
 * @description Full deployment script for TenderLedger.
 *
 * Deployment order (respects constructor dependencies):
 *   1. TenderLib         -- public JSON-builder functions require linking
 *   2. GovNFT
 *   3. AdminNFT
 *   4. AuditorNFT
 *   5. BidderNFT
 *   6. TenderInstance    -- implementation contract (linked to TenderLib)
 *                           deployed in its own transaction to avoid the
 *                           out-of-gas revert when the factory deployed it
 *                           internally alongside WinningNFT
 *   7. TenderFactory     -- receives TenderInstance address as a constructor
 *                           param; internally deploys only WinningNFT
 *
 * Post-deployment:
 *   - Mints GovNFT  -> deployer
 *   - Mints AdminNFT -> deployer  (so tenders can be created immediately)
 *   - Writes addresses to deployments/<network>_<timestamp>.json
 *   - Writes addresses to deployments/<network>_latest.json
 *   - Writes CONTRACT_* variables to .env
 */

import { ethers, network } from 'hardhat';
import fs from 'fs';
import path from 'path';

// ─────────────────────────────────────────────
//  CONSOLE COLOURS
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
//  FILE HELPERS
// ─────────────────────────────────────────────

type DeploymentRecord = Record<string, string>;

/**
 * Persist addresses to two JSON files:
 *   deployments/<network>_<timestamp>.json   -- permanent archive
 *   deployments/<network>_latest.json        -- always the most recent run
 */
function saveDeployment(
  addresses: DeploymentRecord,
  networkName: string,
): void {
  const dir = path.join(__dirname, '..', 'deployments');
  fs.mkdirSync(dir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const archived = path.join(dir, `${networkName}_${timestamp}.json`);
  const latest = path.join(dir, `${networkName}_latest.json`);

  const payload = JSON.stringify(addresses, null, 2);
  fs.writeFileSync(archived, payload, 'utf8');
  fs.writeFileSync(latest, payload, 'utf8');

  log(`  Archived  -> ${archived}`, c.grey);
  log(`  Latest    -> ${latest}`, c.grey);
}

/**
 * Merge CONTRACT_* variables into the .env file.
 * Existing unrelated variables (private keys, RPC URLs) are preserved;
 * contract variables are overwritten on every run.
 */
function updateEnv(updates: DeploymentRecord, envPath: string): void {
  const content = fs.existsSync(envPath)
    ? fs.readFileSync(envPath, 'utf8')
    : '';
  const lines = content.split('\n');
  const envMap = new Map<string, string>();
  const ordered: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      ordered.push(line);
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) {
      ordered.push(line);
      continue;
    }
    const key = line.slice(0, eqIdx).trim();
    envMap.set(key, line);
    ordered.push(key);
  }

  for (const [key, value] of Object.entries(updates)) {
    envMap.set(key, `${key}=${value}`);
    if (!ordered.includes(key)) ordered.push(key);
  }

  const newContent = ordered
    .map((entry) =>
      entry.startsWith('#') || entry.trim() === ''
        ? entry
        : (envMap.get(entry) ?? entry),
    )
    .join('\n');

  fs.writeFileSync(
    envPath,
    newContent.endsWith('\n') ? newContent : newContent + '\n',
    'utf8',
  );
  log(`  .env updated (${Object.keys(updates).length} variables)`, c.green);
}

// ─────────────────────────────────────────────
//  DEPLOY HELPER
// ─────────────────────────────────────────────

// Gas limits tuned per contract size.
// TenderInstance is the largest contract (JSON builders, bidding logic),
// so it gets a higher allowance. Everything else fits in 4 M.
const GAS = {
  default: 4_000_000,
  tenderInstance: 8_000_000, // large: full bidding logic + delegated JSON builders
  tenderFactory: 5_000_000, // medium: deploys WinningNFT internally
} as const;

/**
 * Deploy a contract and wait for it to be mined.
 *
 * @param name      Hardhat contract name (must match the artifact)
 * @param args      Constructor arguments
 * @param options   gasLimit override and/or library links
 *                  Library key format: "contracts/path/Lib.sol:LibName"
 */
async function deploy(
  name: string,
  args: unknown[] = [],
  options: { gasLimit?: number; libraries?: Record<string, string> } = {},
): Promise<{ getAddress(): Promise<string>; [key: string]: unknown }> {
  const { gasLimit = GAS.default, libraries } = options;

  log(`\n  Deploying ${name} ...`, c.yellow);
  const Factory = await ethers.getContractFactory(
    name,
    libraries ? { libraries } : undefined,
  );
  const contract = await Factory.deploy(...args, {
    gasPrice: ethers.parseUnits('3000', 'gwei'),
    gasLimit,
  });
  await contract.waitForDeployment();
  const addr = await contract.getAddress();
  log(`  ${name} deployed -> ${addr}`, c.green);
  return contract as unknown as {
    getAddress(): Promise<string>;
    [key: string]: unknown;
  };
}

// ─────────────────────────────────────────────
//  MAIN
// ─────────────────────────────────────────────

async function main() {
  const [deployer] = await ethers.getSigners();
  const chainId = (await ethers.provider.getNetwork()).chainId;
  const balance = await deployer.provider.getBalance(deployer.address);

  log('\n+======================================================+', c.bright);
  log(
    '|         TenderLedger -- Full Deployment              |',
    c.bright + c.cyan,
  );
  log('+======================================================+', c.bright);
  log(`  Network   : ${network.name} (chainId=${chainId})`, c.blue);
  log(`  Deployer  : ${deployer.address}`, c.cyan);
  log(`  Balance   : ${ethers.formatEther(balance)} ETH/HBAR`, c.cyan);

  // -- 1. TenderLib  ----------------------------------------------------------
  //  Contains `public` JSON-builder functions, so Hardhat treats it as a
  //  deployable library.  Its address is passed as a link to TenderInstance.
  section('1 / 7  --  TenderLib (deployable library)');

  const tenderLib = await deploy('TenderLib');
  const tenderLibAddr = await tenderLib.getAddress();

  // Fully-qualified key required by Hardhat's library-linking API.
  const tenderLibLink = {
    'contracts/libraries/TenderLib.sol:TenderLib': tenderLibAddr,
  };

  // -- 2. Role NFTs  ----------------------------------------------------------
  section('2 / 7  --  Role NFTs');

  const govNFT = await deploy('GovNFT');
  const adminNFT = await deploy('AdminNFT');
  const auditorNFT = await deploy('AuditorNFT');
  const bidderNFT = await deploy('BidderNFT');

  const govNFTAddr = await govNFT.getAddress();
  const adminNFTAddr = await adminNFT.getAddress();
  const auditorNFTAddr = await auditorNFT.getAddress();
  const bidderNFTAddr = await bidderNFT.getAddress();

  // -- 3. TenderInstance implementation  -------------------------------------
  //  Deployed in its own transaction (previously done inside TenderFactory's
  //  constructor alongside WinningNFT, which caused an out-of-gas revert).
  //  Needs TenderLib linked because reviewLog() calls the public JSON builders.
  section('3 / 7  --  TenderInstance (implementation contract)');

  const tenderImpl = await deploy('TenderInstance', [], {
    gasLimit: GAS.tenderInstance,
    libraries: tenderLibLink,
  });
  const tenderImplAddr = await tenderImpl.getAddress();

  // -- 4. TenderFactory  -----------------------------------------------------
  //  Receives the TenderInstance address as a constructor argument.
  //  Only deploys WinningNFT internally, so gas cost is manageable.
  //  TenderFactory only uses internal TenderLib functions (inlined by compiler),
  //  so no library linking is needed here.
  section('4 / 7  --  TenderFactory (+ WinningNFT)');

  const factory = await deploy(
    'TenderFactory',
    [adminNFTAddr, bidderNFTAddr, auditorNFTAddr, tenderImplAddr],
    { gasLimit: GAS.tenderFactory },
  );

  const factoryAddr = await factory.getAddress();
  const winningNFTAddr = await (factory as any).winningNFT();

  log(`  WinningNFT (internal) -> ${winningNFTAddr}`, c.green);

  // -- 5. Seed deployer roles  ------------------------------------------------
  section('5 / 7  --  Minting role tokens to deployer');

  log('\n  Minting GovNFT ...', c.yellow);
  await (await (govNFT as any).mint(deployer.address)).wait();
  log(`  GovNFT  minted -> ${deployer.address}`, c.green);

  log('  Minting AdminNFT ...', c.yellow);
  await (await (adminNFT as any).mint(deployer.address)).wait();
  log(`  AdminNFT minted -> ${deployer.address}`, c.green);

  // -- 6. Persist addresses  --------------------------------------------------
  section('6 / 7  --  Persisting addresses');

  const deployedAt = new Date().toISOString();

  const addresses: DeploymentRecord = {
    TenderLib: tenderLibAddr,
    GovNFT: govNFTAddr,
    AdminNFT: adminNFTAddr,
    AuditorNFT: auditorNFTAddr,
    BidderNFT: bidderNFTAddr,
    TenderImplementation: tenderImplAddr,
    TenderFactory: factoryAddr,
    WinningNFT: winningNFTAddr,
    deployer: deployer.address,
    network: network.name,
    chainId: String(chainId),
    deployedAt,
  };

  log('\n  Writing JSON deployment files ...', c.yellow);
  saveDeployment(addresses, network.name);

  log('\n  Writing contract addresses to .env ...', c.yellow);
  const envPath = path.join(__dirname, '..', '.env');

  updateEnv(
    {
      CONTRACT_NETWORK: network.name,
      CONTRACT_CHAIN_ID: String(chainId),
      CONTRACT_DEPLOYER: deployer.address,
      CONTRACT_TENDER_LIB: tenderLibAddr,
      CONTRACT_GOV_NFT: govNFTAddr,
      CONTRACT_ADMIN_NFT: adminNFTAddr,
      CONTRACT_AUDITOR_NFT: auditorNFTAddr,
      CONTRACT_BIDDER_NFT: bidderNFTAddr,
      CONTRACT_TENDER_IMPLEMENTATION: tenderImplAddr,
      CONTRACT_TENDER_FACTORY: factoryAddr,
      CONTRACT_WINNING_NFT: winningNFTAddr,
      CONTRACT_DEPLOYED_AT: deployedAt,
    },
    envPath,
  );

  // -- 7. Summary  ------------------------------------------------------------
  section('7 / 7  --  Deployment summary');

  const meta = new Set(['deployer', 'network', 'chainId', 'deployedAt']);
  log('', c.reset);
  for (const [key, value] of Object.entries(addresses)) {
    log(`  ${key.padEnd(26)} ${value}`, meta.has(key) ? c.grey : c.cyan);
  }

  log('\n  Deployment complete.\n', c.bright + c.green);
}

main().catch((err) => {
  log('\n  Deployment failed!', c.red + c.bright);
  console.error(err);
  process.exitCode = 1;
});
