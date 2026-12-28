import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { StorageAdapter } from "./adapter.js";

export interface S3StorageConfig {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
}

export class S3StorageAdapter implements StorageAdapter {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor(config: S3StorageConfig) {
    this.bucket = config.bucket;
    this.publicBaseUrl = config.publicBaseUrl.replace(/\/+$/, "");
    this.client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: Boolean(config.endpoint),
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    const cleaned = key.replace(/^[/\\]+/, "").replace(/\\/g, "/");
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: cleaned,
        Body: body,
        ContentType: contentType,
      })
    );
  }

  async delete(key: string): Promise<void> {
    const cleaned = key.replace(/^[/\\]+/, "").replace(/\\/g, "/");
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: cleaned,
      })
    );
  }

  getPublicUrl(key: string): string {
    const cleaned = key.replace(/^[/\\]+/, "").replace(/\\/g, "/");
    return `${this.publicBaseUrl}/${cleaned}`;
  }
}
