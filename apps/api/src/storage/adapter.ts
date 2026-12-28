import path from "node:path";
import { LocalStorageAdapter } from "./local.js";
import { S3StorageAdapter } from "./s3.js";

export interface StorageAdapter {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  getPublicUrl(key: string): string;
}

export function createStorageFromEnv(env: NodeJS.ProcessEnv = process.env): {
  storage: StorageAdapter;
  localUploadsDir?: string;
} {
  const driver = (env.STORAGE_DRIVER ?? "local").toLowerCase();

  if (driver === "s3") {
    const bucket = env.S3_BUCKET;
    const accessKeyId = env.S3_ACCESS_KEY_ID;
    const secretAccessKey = env.S3_SECRET_ACCESS_KEY;
    const publicBaseUrl = env.S3_PUBLIC_BASE_URL;

    if (!bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
      throw new Error(
        "STORAGE_DRIVER=s3 requires S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_PUBLIC_BASE_URL"
      );
    }

    return {
      storage: new S3StorageAdapter({
        endpoint: env.S3_ENDPOINT || undefined,
        region: env.S3_REGION || "auto",
        bucket,
        accessKeyId,
        secretAccessKey,
        publicBaseUrl,
      }),
    };
  }

  const uploadDir = path.resolve(env.UPLOAD_DIR || "./uploads");
  return {
    storage: new LocalStorageAdapter(uploadDir),
    localUploadsDir: uploadDir,
  };
}
