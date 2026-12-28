import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageAdapter } from "./adapter.js";

export class LocalStorageAdapter implements StorageAdapter {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
  }

  private resolveSafePath(key: string): string {
    const normalized = key.replace(/^[/\\]+/, "");
    const target = path.resolve(this.baseDir, normalized);
    if (target !== this.baseDir && !target.startsWith(this.baseDir + path.sep)) {
      throw new Error("Invalid storage key path");
    }
    return target;
  }

  async put(key: string, body: Buffer, _contentType: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, body);
  }

  async delete(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    try {
      await unlink(filePath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
    }
  }

  getPublicUrl(key: string): string {
    const cleaned = key.replace(/^[/\\]+/, "").replace(/\\/g, "/");
    return `/uploads/${cleaned}`;
  }
}
