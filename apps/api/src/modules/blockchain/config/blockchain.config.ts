import { registerAs } from '@nestjs/config';

/**
 * @notice Blockchain configuration loaded from environment variables.
 * @dev Centralises all RPC, signer and contract address configuration.
 */
export default registerAs('blockchain', () => ({
  rpcUrl: process.env.HEDERA_RPC_URL ?? 'https://testnet.hashio.io/api',
  chainId: Number(process.env.HEDERA_CHAIN_ID ?? 296),
  privateKey: process.env.PRIVATE_KEY ?? '',
  contracts: {
    tenderFactory: process.env.CONTRACT_TENDER_FACTORY ?? '',
    adminNFT: process.env.CONTRACT_ADMIN_NFT ?? '',
    auditorNFT: process.env.CONTRACT_AUDITOR_NFT ?? '',
    bidderNFT: process.env.CONTRACT_BIDDER_NFT ?? '',
    govNFT: process.env.CONTRACT_GOV_NFT ?? '',
  },
  confirmations: Number(process.env.TX_CONFIRMATIONS ?? 1),
}));

export interface BlockchainConfig {
  rpcUrl: string;
  chainId: number;
  privateKey: string;
  contracts: {
    tenderFactory: string;
    adminNFT: string;
    auditorNFT: string;
    bidderNFT: string;
    govNFT: string;
  };
  confirmations: number;
}
