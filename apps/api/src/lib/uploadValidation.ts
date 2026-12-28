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
  canonicalMime: string;
  maxBytes: number;
  matchesMagic: (buf: Buffer) => boolean;
}

const IMAGE_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const PDF_MAX_BYTES = 20 * 1024 * 1024; // 20 MB
const MODEL_3D_MAX_BYTES = 25 * 1024 * 1024; // 25 MB

const GLB_RULE: AllowedTypeRule = {
  ext: ".glb",
  canonicalMime: "model/gltf-binary",
  maxBytes: MODEL_3D_MAX_BYTES,
  matchesMagic: (buf) =>
    buf.length >= 4 &&
    buf[0] === 0x67 && // g
    buf[1] === 0x6c && // l
    buf[2] === 0x54 && // T
    buf[3] === 0x46, // F
};

const ALLOWED_TYPES: Record<string, AllowedTypeRule> = {
  "image/jpeg": {
    ext: ".jpg",
    canonicalMime: "image/jpeg",
    maxBytes: IMAGE_MAX_BYTES,
    matchesMagic: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  "image/png": {
    ext: ".png",
    canonicalMime: "image/png",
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
    canonicalMime: "image/webp",
    maxBytes: IMAGE_MAX_BYTES,
    matchesMagic: (buf) =>
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP",
  },
  "application/pdf": {
    ext: ".pdf",
    canonicalMime: "application/pdf",
    maxBytes: PDF_MAX_BYTES,
    matchesMagic: (buf) =>
      buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-",
  },
  "model/gltf-binary": GLB_RULE,
};

export interface ValidatedUpload {
  buffer: Buffer;
  mimeType: string;
  ext: string;
  sizeBytes: number;
}

export async function validateUploadFile(file: File): Promise<ValidatedUpload> {
  const mimeType = file.type.toLowerCase().trim();
  const lowerName = file.name.toLowerCase();
  const isGlbFallback =
    lowerName.endsWith(".glb") &&
    (mimeType === "" || mimeType === "application/octet-stream" || mimeType === "model/gltf-binary");

  const rule = isGlbFallback ? GLB_RULE : ALLOWED_TYPES[mimeType];
  if (!rule) {
    throw new UploadValidationError(
      400,
      `Unsupported file type "${file.type || "unknown"}". Allowed: JPG, PNG, WebP, PDF, GLB.`
    );
  }

  if (file.size <= 0) {
    throw new UploadValidationError(400, "Uploaded file is empty.");
  }

  if (file.size > rule.maxBytes) {
    const limitMb = Math.round(rule.maxBytes / (1024 * 1024));
    throw new UploadValidationError(
      413,
      `File exceeds maximum allowed size (${limitMb} MB for ${rule.canonicalMime}).`
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!rule.matchesMagic(buffer)) {
    throw new UploadValidationError(
      400,
      `File contents do not match declared MIME type "${rule.canonicalMime}".`
    );
  }

  return {
    buffer,
    mimeType: rule.canonicalMime,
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
  if (lower.endsWith(".glb")) return "model/gltf-binary";
  return "application/octet-stream";
}
