-- CreateEnum
CREATE TYPE "terms_kind" AS ENUM ('terms', 'privacy');

-- CreateTable
CREATE TABLE "terms_versions" (
    "id" UUID NOT NULL,
    "kind" "terms_kind" NOT NULL,
    "version" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "published_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "terms_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "terms_acceptances" (
    "user_id" UUID NOT NULL,
    "terms_version_id" UUID NOT NULL,
    "accepted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "terms_acceptances_pkey" PRIMARY KEY ("user_id","terms_version_id")
);

-- CreateIndex
CREATE INDEX "terms_versions_kind_published_at_idx" ON "terms_versions"("kind", "published_at");

-- CreateIndex
CREATE UNIQUE INDEX "terms_versions_kind_version_key" ON "terms_versions"("kind", "version");

-- CreateIndex
CREATE INDEX "terms_acceptances_terms_version_id_idx" ON "terms_acceptances"("terms_version_id");

-- AddForeignKey
ALTER TABLE "terms_acceptances" ADD CONSTRAINT "terms_acceptances_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terms_acceptances" ADD CONSTRAINT "terms_acceptances_terms_version_id_fkey" FOREIGN KEY ("terms_version_id") REFERENCES "terms_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
