import { createPrivateKey, createPublicKey, type KeyObject } from "node:crypto";

import { z } from "zod";

import { parseVersion } from "../common/app-version.js";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  PORT: z.coerce.number().int().min(1).max(65535),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
  MIN_APP_VERSION: z
    .string()
    .refine((value) => parseVersion(value) !== undefined, "must be a version like 1.2.3"),
  ADMIN_TOTP_ENC_KEY: z
    .string()
    .refine(
      (value) => Buffer.from(value, "base64").length === 32,
      "must be 32 bytes, base64-encoded (see .env.example)",
    ),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_SECURE: z.enum(["true", "false"]),
  MAIL_FROM: z.string().min(3),
  ACCOUNT_URL: z.url({ protocol: /^https?$/ }),
  S3_ENDPOINT: z.url({ protocol: /^https?$/ }),
  S3_REGION: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_FORCE_PATH_STYLE: z.enum(["true", "false"]),
  S3_BUCKET_PRIVATE: z.string().min(3),
  S3_BUCKET_MEDIA: z.string().min(3),
  JWT_PRIVATE_KEY: z
    .string()
    .refine(
      (value) => parseEd25519PrivateKey(value) !== undefined,
      "must be an Ed25519 private key: PKCS#8 DER, base64-encoded (see .env.example)",
    ),
});

/** An Ed25519 private key from base64 PKCS#8 DER, or `undefined` if it is not one. */
function parseEd25519PrivateKey(value: string): KeyObject | undefined {
  try {
    const key = createPrivateKey({
      key: Buffer.from(value, "base64"),
      format: "der",
      type: "pkcs8",
    });
    return key.asymmetricKeyType === "ed25519" ? key : undefined;
  } catch {
    return undefined;
  }
}

/** Validated configuration. Injected by class; there is one instance per process. */
export abstract class AppConfig {
  abstract readonly nodeEnv: "development" | "test" | "production";
  abstract readonly port: number;
  abstract readonly logLevel: string;
  abstract readonly databaseUrl: string;
  abstract readonly redisUrl: string;
  abstract readonly minAppVersion: string;
  /** 32-byte key that encrypts admin TOTP secrets at rest (TS §6.4). */
  abstract readonly adminTotpEncKey: Buffer;
  /** Outgoing mail (TS §13): Mailpit locally, the email provider's SMTP when deployed. */
  abstract readonly smtp: {
    readonly host: string;
    readonly port: number;
    /** No authentication when empty (Mailpit). */
    readonly user?: string;
    readonly password?: string;
    /** TLS from the start (port 465); otherwise STARTTLS when the server offers it. */
    readonly secure: boolean;
  };
  /** Sender, e.g. `Epic Adventure Agility <no-reply@example.com>`. */
  abstract readonly mailFrom: string;
  /**
   * Base URL of the public account pages (set password, reset password), without a trailing
   * slash; email links point to `<accountUrl>/invite/<token>` (TS §6.1).
   */
  abstract readonly accountUrl: string;
  /**
   * Ed25519 key pair that signs and verifies the app's access tokens and login tickets
   * (TS §6.2). The public key is derived from `JWT_PRIVATE_KEY`.
   */
  abstract readonly jwtKeys: { readonly privateKey: KeyObject; readonly publicKey: KeyObject };
  /** S3-compatible object storage (TS §2, §14): RustFS locally. */
  abstract readonly storage: {
    readonly endpoint: string;
    readonly region: string;
    readonly accessKeyId: string;
    readonly secretAccessKey: string;
    /** Path-style URLs (`http://host/bucket/key`), needed for RustFS. */
    readonly forcePathStyle: boolean;
    /** Originals, photos, covers, audio: never public; read through pre-signed URLs only. */
    readonly privateBucket: string;
    /** Encrypted HLS segments and posters, served by the CDN. */
    readonly mediaBucket: string;
  };
}

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(
      `Invalid configuration. Fix these environment variables (see .env.example):\n` +
        problems.map((problem) => `  - ${problem}`).join("\n"),
    );
    this.name = "ConfigError";
  }
}

/** Reads and validates the environment; throws `ConfigError` listing every problem at once. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(
      result.error.issues.map((issue) => {
        const name = issue.path.join(".");
        return env[name] === undefined || env[name] === ""
          ? `${name} is missing`
          : `${name} ${issue.message}`;
      }),
    );
  }
  const e = result.data;
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    logLevel: e.LOG_LEVEL,
    databaseUrl: e.DATABASE_URL,
    redisUrl: e.REDIS_URL,
    minAppVersion: e.MIN_APP_VERSION,
    adminTotpEncKey: Buffer.from(e.ADMIN_TOTP_ENC_KEY, "base64"),
    smtp: {
      host: e.SMTP_HOST,
      port: e.SMTP_PORT,
      ...(e.SMTP_USER && { user: e.SMTP_USER, password: e.SMTP_PASSWORD ?? "" }),
      secure: e.SMTP_SECURE === "true",
    },
    mailFrom: e.MAIL_FROM,
    accountUrl: e.ACCOUNT_URL.replace(/\/+$/, ""),
    jwtKeys: ed25519KeyPair(e.JWT_PRIVATE_KEY),
    storage: {
      endpoint: e.S3_ENDPOINT,
      region: e.S3_REGION,
      accessKeyId: e.S3_ACCESS_KEY_ID,
      secretAccessKey: e.S3_SECRET_ACCESS_KEY,
      forcePathStyle: e.S3_FORCE_PATH_STYLE === "true",
      privateBucket: e.S3_BUCKET_PRIVATE,
      mediaBucket: e.S3_BUCKET_MEDIA,
    },
  };
}

function ed25519KeyPair(value: string): { privateKey: KeyObject; publicKey: KeyObject } {
  const privateKey = parseEd25519PrivateKey(value);
  if (!privateKey) throw new Error("JWT_PRIVATE_KEY was validated above");
  return { privateKey, publicKey: createPublicKey(privateKey) };
}
