import { describe, expect, it } from "@jest/globals";

import { ConfigError, loadConfig } from "./config.js";

const valid = {
  NODE_ENV: "test",
  PORT: "3000",
  LOG_LEVEL: "info",
  DATABASE_URL: "postgresql://eaa:eaa@localhost:5432/eaa",
  REDIS_URL: "redis://localhost:6379",
  MIN_APP_VERSION: "1.0.0",
  ADMIN_TOTP_ENC_KEY: Buffer.alloc(32, 7).toString("base64"),
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
  SMTP_USER: "",
  SMTP_PASSWORD: "",
  SMTP_SECURE: "false",
  MAIL_FROM: "Epic Adventure Agility <no-reply@localhost>",
  ACCOUNT_URL: "http://localhost:5173/account/",
  S3_ENDPOINT: "http://localhost:9000",
  S3_REGION: "eu-central-1",
  S3_ACCESS_KEY_ID: "eaa-local",
  S3_SECRET_ACCESS_KEY: "eaa-local-secret",
  S3_FORCE_PATH_STYLE: "true",
  S3_BUCKET_PRIVATE: "private",
  S3_BUCKET_MEDIA: "media",
  JWT_PRIVATE_KEY: "MC4CAQAwBQYDK2VwBCIEIBhQXby4lkAjk96tFeT+PUPzwXBtwJQb+BPYsW/xEIkH",
};

describe("loadConfig", () => {
  it("returns typed values for a valid environment", () => {
    const config = loadConfig(valid);
    expect(config.port).toBe(3000);
    expect(config.minAppVersion).toBe("1.0.0");
    expect(config.adminTotpEncKey).toHaveLength(32);
    expect(config.accountUrl).toBe("http://localhost:5173/account");
  });

  it("reads SMTP settings; empty credentials mean no authentication", () => {
    expect(loadConfig(valid).smtp).toEqual({ host: "localhost", port: 1025, secure: false });
    const withAuth = loadConfig({
      ...valid,
      SMTP_USER: "u",
      SMTP_PASSWORD: "p",
      SMTP_SECURE: "true",
    });
    expect(withAuth.smtp).toEqual({
      host: "localhost",
      port: 1025,
      user: "u",
      password: "p",
      secure: true,
    });
  });

  it("rejects a TOTP encryption key that is not 32 bytes", () => {
    expect(() => loadConfig({ ...valid, ADMIN_TOTP_ENC_KEY: "c2hvcnQ=" })).toThrow(
      "ADMIN_TOTP_ENC_KEY must be 32 bytes",
    );
  });

  it("derives the JWT public key and rejects a key that is not Ed25519", () => {
    const { jwtKeys } = loadConfig(valid);
    expect(jwtKeys.privateKey.asymmetricKeyType).toBe("ed25519");
    expect(jwtKeys.publicKey.type).toBe("public");
    expect(() => loadConfig({ ...valid, JWT_PRIVATE_KEY: "bm90IGEga2V5" })).toThrow(
      "JWT_PRIVATE_KEY must be an Ed25519 private key",
    );
  });

  it("names every missing or invalid variable in one error", () => {
    const { DATABASE_URL: _omit, ...missingDb } = valid;
    let error: unknown;
    try {
      loadConfig({ ...missingDb, PORT: "not-a-port", MIN_APP_VERSION: "latest" });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ConfigError);
    const message = (error as ConfigError).message;
    expect(message).toContain("DATABASE_URL is missing");
    expect(message).toContain("PORT");
    expect(message).toContain("MIN_APP_VERSION must be a version like 1.2.3");
  });
});
