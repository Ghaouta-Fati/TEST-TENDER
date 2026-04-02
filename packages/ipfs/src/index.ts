/*import { PinataSDK } from 'pinata-web3';

export interface IpfsUploadResponse {
  IpfsHash: string;
  PinSize: number;
  Timestamp: string;
}

export class IpfsService {
  private pinata: PinataSDK;

  constructor(pinataJwt: string, gatewayUrl: string) {
    if (!pinataJwt || !gatewayUrl) {
      throw new Error('IPFS Configuration missing: PINATA_JWT or GATEWAY_URL');
    }
    
    this.pinata = new PinataSDK({
      pinataJwt: pinataJwt,
      pinataGateway: gatewayUrl,
    });
  }

  // Upload JSON metadata (Perfect for Hedera HTS/NFTs)
  async uploadMetadata(metadata: Record<string, unknown>): Promise<IpfsUploadResponse> {
    try {
      const response = await this.pinata.upload.json(metadata);
      return response;
    } catch (error) {
      throw new Error(`Failed to upload metadata to IPFS: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Upload a file (e.g., an image for an NFT)
  async uploadFile(file: File): Promise<IpfsUploadResponse> {
    try {
      const response = await this.pinata.upload.file(file);
      return response;
    } catch (error) {
      throw new Error(`Failed to upload file to IPFS: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Helper to generate the gateway URL
  getGatewayUrl(cid: string): string {
    return `https://${this.pinata.config?.pinataGateway}/ipfs/${cid}`;
  }
}

*/
