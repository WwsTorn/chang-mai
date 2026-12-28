export class UploadValidationError extends Error {
  readonly status: 400 | 413;

  constructor(status: 400 | 413, message: string) {
    super(message);
    this.name = "UploadValidationError";
    this.status = status;
  }
}

interface AllowedTypeRule {
  ext: string;
  maxBytes: number;
  matchesMagic: (buf: Buffer) => boolean;
}

const IMAGE_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const PDF_MAX_BYTES = 20 * 1024 * 1024; // 20 MB

const ALLOWED_TYPES: Record<string, AllowedTypeRule> = {
  "image/jpeg": {
    ext: ".jpg",
    maxBytes: IMAGE_MAX_BYTES,
    matchesMagic: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  "image/png": {
    ext: ".png",
    maxBytes: IMAGE_MAX_BYTES,
    matchesMagic: (buf) =>
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a,
  },
  "image/webp": {
    ext: ".webp",
    maxBytes: IMAGE_MAX_BYTES,
    matchesMagic: (buf) =>
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP",
  },
  "application/pdf": {
    ext: ".pdf",
    maxBytes: PDF_MAX_BYTES,
    matchesMagic: (buf) =>
      buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-",
  },
};

export interface ValidatedUpload {
  buffer: Buffer;
  mimeType: string;
  ext: string;
  sizeBytes: number;
}

export async function validateUploadFile(file: File): Promise<ValidatedUpload> {
  const mimeType = file.type.toLowerCase().trim();
  const rule = ALLOWED_TYPES[mimeType];
  if (!rule) {
    throw new UploadValidationError(
      400,
      `Unsupported file type "${file.type || "unknown"}". Allowed: JPG, PNG, WebP, PDF.`
    );
  }

  if (file.size <= 0) {
    throw new UploadValidationError(400, "Uploaded file is empty.");
  }

  if (file.size > rule.maxBytes) {
    const limitMb = Math.round(rule.maxBytes / (1024 * 1024));
    throw new UploadValidationError(
      413,
      `File exceeds maximum allowed size (${limitMb} MB for ${mimeType}).`
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!rule.matchesMagic(buffer)) {
    throw new UploadValidationError(
      400,
      `File contents do not match declared MIME type "${mimeType}".`
    );
  }

  return {
    buffer,
    mimeType,
    ext: rule.ext,
    sizeBytes: buffer.length,
  };
}

export function getMimeTypeForExtension(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
}
