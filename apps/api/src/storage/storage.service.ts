import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Injectable, type OnModuleDestroy } from "@nestjs/common";

import { AppConfig } from "../config/config.js";

/** A pre-signed read URL for the admin web app stays valid at least this long. */
export const ADMIN_READ_URL_TTL_S = 60 * 60;
/**
 * Read URLs are signed as of the start of the current window, so the same object gets the same
 * URL for the whole window and the browser can cache it.
 */
const SIGNING_WINDOW_S = 30 * 60;

/** Objects in the private bucket (TS §2, §14): never public, read through pre-signed URLs. */
@Injectable()
export class StorageService implements OnModuleDestroy {
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(config: AppConfig) {
    const { storage } = config;
    this.s3 = new S3Client({
      endpoint: storage.endpoint,
      region: storage.region,
      forcePathStyle: storage.forcePathStyle,
      credentials: {
        accessKeyId: storage.accessKeyId,
        secretAccessKey: storage.secretAccessKey,
      },
    });
    this.bucket = storage.privateBucket;
  }

  async putPrivate(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }),
    );
  }

  /** Deleting a missing object succeeds (S3 semantics). */
  async deletePrivate(key: string): Promise<void> {
    await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  /**
   * A pre-signed GET URL, valid for at least `ttlSeconds` and the same within one signing
   * window. Signing is local: no request to the store.
   */
  signedReadUrl(key: string, ttlSeconds = ADMIN_READ_URL_TTL_S, now = Date.now()): Promise<string> {
    const windowMs = SIGNING_WINDOW_S * 1000;
    return getSignedUrl(this.s3, new GetObjectCommand({ Bucket: this.bucket, Key: key }), {
      signingDate: new Date(Math.floor(now / windowMs) * windowMs),
      expiresIn: ttlSeconds + SIGNING_WINDOW_S,
    });
  }

  onModuleDestroy(): void {
    this.s3.destroy();
  }
}
