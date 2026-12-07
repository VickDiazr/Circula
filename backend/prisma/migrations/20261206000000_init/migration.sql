-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "role" AS ENUM ('PERSON', 'BUSINESS', 'MODERATOR');

-- CreateEnum
CREATE TYPE "account_status" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'DELETED');

-- CreateEnum
CREATE TYPE "listing_status" AS ENUM ('ACTIVE', 'PAUSED', 'WITHDRAWN', 'DELETED');

-- CreateEnum
CREATE TYPE "reservation_status" AS ENUM ('PENDING', 'ACCEPTED', 'PAYMENT_PENDING', 'PAID', 'DELIVERED', 'RETURNED', 'COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "delivery_method" AS ENUM ('PICKUP', 'SHIPPING');

-- CreateEnum
CREATE TYPE "payment_purpose" AS ENUM ('RESERVATION', 'SUBSCRIPTION');

-- CreateEnum
CREATE TYPE "payment_status" AS ENUM ('PENDING', 'APPROVED', 'DECLINED', 'TIMEOUT', 'REFUNDED');

-- CreateEnum
CREATE TYPE "report_type" AS ENUM ('DAMAGE', 'NOT_RETURNED', 'NOT_DELIVERED', 'NOT_AS_DESCRIBED', 'LISTING');

-- CreateEnum
CREATE TYPE "report_status" AS ENUM ('OPEN', 'IN_REVIEW', 'ACCEPTED', 'REJECTED');

-- CreateTable
CREATE TABLE "profile" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "role" "role" NOT NULL,
    "status" "account_status" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "email_verified_at" TIMESTAMPTZ(3),
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "avatar_key" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person" (
    "profile_id" INTEGER NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "national_id" VARCHAR(20),

    CONSTRAINT "person_pkey" PRIMARY KEY ("profile_id")
);

-- CreateTable
CREATE TABLE "business" (
    "profile_id" INTEGER NOT NULL,
    "nit" VARCHAR(20),
    "plan_id" INTEGER NOT NULL,
    "plan_expires_at" TIMESTAMPTZ(3),

    CONSTRAINT "business_pkey" PRIMARY KEY ("profile_id")
);

-- CreateTable
CREATE TABLE "plan" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "price_monthly" INTEGER NOT NULL,
    "max_active_listings" INTEGER,

    CONSTRAINT "plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent" (
    "id" SERIAL NOT NULL,
    "profile_id" INTEGER NOT NULL,
    "policy_version" VARCHAR(20) NOT NULL,
    "adult_confirmed" BOOLEAN NOT NULL,
    "accepted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_verification_code" (
    "id" SERIAL NOT NULL,
    "profile_id" INTEGER NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_verification_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_token" (
    "id" SERIAL NOT NULL,
    "profile_id" INTEGER NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(50) NOT NULL,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zone" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "city" VARCHAR(60) NOT NULL DEFAULT 'Bogotá',

    CONSTRAINT "zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing" (
    "id" SERIAL NOT NULL,
    "owner_id" INTEGER NOT NULL,
    "category_id" INTEGER NOT NULL,
    "zone_id" INTEGER NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "description" TEXT NOT NULL,
    "price_per_day" INTEGER NOT NULL,
    "pickup_address" TEXT NOT NULL,
    "status" "listing_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "listing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_image" (
    "id" SERIAL NOT NULL,
    "listing_id" INTEGER NOT NULL,
    "object_key" VARCHAR(300) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "listing_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation" (
    "id" SERIAL NOT NULL,
    "listing_id" INTEGER NOT NULL,
    "renter_id" INTEGER NOT NULL,
    "status" "reservation_status" NOT NULL DEFAULT 'PENDING',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "delivery_method" "delivery_method" NOT NULL DEFAULT 'PICKUP',
    "price_per_day" INTEGER NOT NULL,
    "rental_amount" INTEGER NOT NULL,
    "commission_amount" INTEGER NOT NULL DEFAULT 0,
    "service_fee" INTEGER NOT NULL DEFAULT 0,
    "shipping_cost" INTEGER NOT NULL DEFAULT 0,
    "policy_cost" INTEGER NOT NULL DEFAULT 0,
    "total_amount" INTEGER NOT NULL,
    "expires_at" TIMESTAMPTZ(3),
    "delivered_at" TIMESTAMPTZ(3),
    "returned_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" SERIAL NOT NULL,
    "purpose" "payment_purpose" NOT NULL,
    "reservation_id" INTEGER,
    "business_id" INTEGER,
    "plan_id" INTEGER,
    "amount" INTEGER NOT NULL,
    "status" "payment_status" NOT NULL DEFAULT 'PENDING',
    "gateway_ref" VARCHAR(100),
    "idempotency_key" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report" (
    "id" SERIAL NOT NULL,
    "type" "report_type" NOT NULL,
    "status" "report_status" NOT NULL DEFAULT 'OPEN',
    "creator_id" INTEGER NOT NULL,
    "reported_id" INTEGER NOT NULL,
    "reservation_id" INTEGER,
    "listing_id" INTEGER,
    "description" TEXT NOT NULL,
    "resolved_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_image" (
    "id" SERIAL NOT NULL,
    "report_id" INTEGER NOT NULL,
    "object_key" VARCHAR(300) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_log" (
    "id" BIGSERIAL NOT NULL,
    "actor_id" INTEGER,
    "action" VARCHAR(50) NOT NULL,
    "entity" VARCHAR(50) NOT NULL,
    "entity_id" INTEGER,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profile_email_key" ON "profile"("email");

-- CreateIndex
CREATE UNIQUE INDEX "person_national_id_key" ON "person"("national_id");

-- CreateIndex
CREATE UNIQUE INDEX "business_nit_key" ON "business"("nit");

-- CreateIndex
CREATE UNIQUE INDEX "plan_code_key" ON "plan"("code");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_token_token_hash_key" ON "refresh_token"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "category_name_key" ON "category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "zone_city_name_key" ON "zone"("city", "name");

-- CreateIndex
CREATE INDEX "listing_owner_id_status_idx" ON "listing"("owner_id", "status");

-- CreateIndex
CREATE INDEX "listing_status_category_id_zone_id_idx" ON "listing"("status", "category_id", "zone_id");

-- CreateIndex
CREATE UNIQUE INDEX "listing_image_object_key_key" ON "listing_image"("object_key");

-- CreateIndex
CREATE UNIQUE INDEX "listing_image_listing_id_sort_order_key" ON "listing_image"("listing_id", "sort_order");

-- CreateIndex
CREATE INDEX "reservation_renter_id_status_idx" ON "reservation"("renter_id", "status");

-- CreateIndex
CREATE INDEX "reservation_listing_id_status_idx" ON "reservation"("listing_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payment_gateway_ref_key" ON "payment"("gateway_ref");

-- CreateIndex
CREATE UNIQUE INDEX "payment_idempotency_key_key" ON "payment"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "report_image_object_key_key" ON "report_image"("object_key");

-- CreateIndex
CREATE UNIQUE INDEX "report_image_report_id_sort_order_key" ON "report_image"("report_id", "sort_order");

-- CreateIndex
CREATE INDEX "event_log_created_at_idx" ON "event_log"("created_at");

-- CreateIndex
CREATE INDEX "event_log_entity_entity_id_idx" ON "event_log"("entity", "entity_id");

-- AddForeignKey
ALTER TABLE "person" ADD CONSTRAINT "person_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business" ADD CONSTRAINT "business_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business" ADD CONSTRAINT "business_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent" ADD CONSTRAINT "consent_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_verification_code" ADD CONSTRAINT "email_verification_code_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_token" ADD CONSTRAINT "refresh_token_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing" ADD CONSTRAINT "listing_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing" ADD CONSTRAINT "listing_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing" ADD CONSTRAINT "listing_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_image" ADD CONSTRAINT "listing_image_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_renter_id_fkey" FOREIGN KEY ("renter_id") REFERENCES "person"("profile_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business"("profile_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_reported_id_fkey" FOREIGN KEY ("reported_id") REFERENCES "profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_image" ADD CONSTRAINT "report_image_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "report"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_log" ADD CONSTRAINT "event_log_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;


CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_no_overlap" EXCLUDE USING gist ("listing_id" WITH =, daterange("start_date", "end_date", '[]') WITH &&) WHERE ("status" IN ('ACCEPTED', 'PAYMENT_PENDING', 'PAID', 'DELIVERED'));
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_dates_check" CHECK ("end_date" >= "start_date");
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_amounts_check" CHECK ("price_per_day" > 0 AND "rental_amount" > 0 AND "commission_amount" >= 0 AND "commission_amount" <= "rental_amount" AND "service_fee" >= 0 AND "shipping_cost" >= 0 AND "policy_cost" >= 0);
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_total_check" CHECK ("total_amount" = "rental_amount" + "service_fee" + "shipping_cost" + "policy_cost");
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_shipping_check" CHECK ("delivery_method" = 'SHIPPING' OR "shipping_cost" = 0);
ALTER TABLE "listing" ADD CONSTRAINT "listing_price_check" CHECK ("price_per_day" > 0);
ALTER TABLE "listing_image" ADD CONSTRAINT "listing_image_sort_order_check" CHECK ("sort_order" BETWEEN 0 AND 7);
ALTER TABLE "report_image" ADD CONSTRAINT "report_image_sort_order_check" CHECK ("sort_order" BETWEEN 0 AND 7);
ALTER TABLE "payment" ADD CONSTRAINT "payment_amount_check" CHECK ("amount" > 0);
ALTER TABLE "payment" ADD CONSTRAINT "payment_target_check" CHECK (("purpose" = 'RESERVATION' AND "reservation_id" IS NOT NULL AND "business_id" IS NULL AND "plan_id" IS NULL) OR ("purpose" = 'SUBSCRIPTION' AND "reservation_id" IS NULL AND "business_id" IS NOT NULL AND "plan_id" IS NOT NULL));
CREATE UNIQUE INDEX "payment_one_approved_per_reservation" ON "payment" ("reservation_id") WHERE "status" = 'APPROVED';
ALTER TABLE "report" ADD CONSTRAINT "report_target_check" CHECK (num_nonnulls("reservation_id", "listing_id") = 1);
ALTER TABLE "report" ADD CONSTRAINT "report_type_target_check" CHECK (("type" = 'LISTING') = ("listing_id" IS NOT NULL));
ALTER TABLE "report" ADD CONSTRAINT "report_not_self_check" CHECK ("creator_id" <> "reported_id");
ALTER TABLE "profile" ADD CONSTRAINT "profile_email_lower_check" CHECK ("email" = lower("email"));
ALTER TABLE "profile" ADD CONSTRAINT "profile_failed_attempts_check" CHECK ("failed_login_attempts" >= 0);
ALTER TABLE "consent" ADD CONSTRAINT "consent_adult_check" CHECK ("adult_confirmed");
ALTER TABLE "plan" ADD CONSTRAINT "plan_price_check" CHECK ("price_monthly" >= 0);
ALTER TABLE "plan" ADD CONSTRAINT "plan_limit_check" CHECK ("max_active_listings" IS NULL OR "max_active_listings" > 0);
