import { HardhatUserConfig } from 'hardhat/config';
import '@nomicfoundation/hardhat-toolbox';
import '@nomicfoundation/hardhat-verify';
import 'dotenv/config';

const PRIVATE_KEY = process.env.PRIVATE_KEY ?? '0x' + '0'.repeat(64);
const HEDERA_RPC = process.env.HEDERA_RPC ?? 'https://testnet.hashio.io/api';
const ETHERSCAN_KEY = process.env.ETHERSCAN_KEY ?? 'dummy_key_for_hashscan';

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.24',
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      evmVersion: 'cancun',
      viaIR: true, // Required for complex contracts to avoid "Stack too deep"
    },
  },

  networks: {
    // ── Local development ──────────────────────────────────────────────────
    hardhat: {
      chainId: 31337,
      allowUnlimitedContractSize: false,
    },
    localhost: {
      url: 'http://127.0.0.1:8545',
    },

    // ── Hedera Testnet (via JSON-RPC Relay) ────────────────────────────────
    hederaTestnet: {
      url: HEDERA_RPC,
      chainId: 296,
      accounts: [PRIVATE_KEY],
      gasPrice: 2_000_000_000_000, // 20 gwei — minimum accepted by Hedera relay
      gas: 15_000_000, // explicit gas limit
    },

    // ── Hedera Mainnet ─────────────────────────────────────────────────────
    hederaMainnet: {
      url: 'https://mainnet.hashio.io/api',
      chainId: 295,
      accounts: [PRIVATE_KEY],
      gasPrice: 'auto',
    },
  },

  gasReporter: {
    enabled: process.env.REPORT_GAS === 'true',
    currency: 'USD',
    outputFile: 'gas-report.txt',
    noColors: true,
  },

  paths: {
    sources: './contracts',
    tests: './test',
    cache: './cache',
    artifacts: './artifacts',
  },

  // TypeScript Configuration (if used)
  typechain: {
    outDir: '../../apps/api/src/contracts',
    target: 'ethers-v6',
    alwaysGenerateOverloads: false,
    externalArtifacts: ['externalArtifacts/*.json'],
    dontOverrideCompile: false,
  },
  sourcify: {
    enabled: true,
    apiUrl: 'https://sourcify.dev/server',
    // Optional: specify a different Sourcify repository
    browserUrl: 'https://repo.sourcify.dev',
  },
};

export default config;
