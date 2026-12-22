-- CreateEnum
CREATE TYPE "gender" AS ENUM ('MEN', 'WOMEN', 'KIDS', 'UNISEX');

-- CreateEnum
CREATE TYPE "color_family" AS ENUM ('BLACK', 'WHITE', 'GREY', 'RED', 'BLUE', 'GREEN', 'YELLOW', 'ORANGE', 'PINK', 'PURPLE', 'BROWN', 'MULTI');

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "parent_id" UUID,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sports" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_sports" (
    "product_id" UUID NOT NULL,
    "sport_id" UUID NOT NULL,

    CONSTRAINT "product_sports_pkey" PRIMARY KEY ("product_id","sport_id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "gender" "gender" NOT NULL,
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "colorways" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "style_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "colors" "color_family"[],
    "price" INTEGER NOT NULL,
    "sale_price" INTEGER,
    "released_at" TIMESTAMPTZ NOT NULL,
    "featured_rank" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "colorways_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_images" (
    "id" UUID NOT NULL,
    "colorway_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skus" (
    "id" UUID NOT NULL,
    "colorway_id" UUID NOT NULL,
    "size" TEXT NOT NULL,
    "size_order" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skus_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "categories_parent_id_idx" ON "categories"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "sports_slug_key" ON "sports"("slug");

-- CreateIndex
CREATE INDEX "product_sports_sport_id_idx" ON "product_sports"("sport_id");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "colorways_style_code_key" ON "colorways"("style_code");

-- CreateIndex
CREATE INDEX "colorways_product_id_idx" ON "colorways"("product_id");

-- CreateIndex
CREATE INDEX "colorways_is_active_released_at_idx" ON "colorways"("is_active", "released_at" DESC);

-- CreateIndex
CREATE INDEX "colorways_colors_idx" ON "colorways" USING GIN ("colors");

-- CreateIndex
CREATE INDEX "product_images_colorway_id_position_idx" ON "product_images"("colorway_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "skus_colorway_id_size_key" ON "skus"("colorway_id", "size");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_sports" ADD CONSTRAINT "product_sports_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_sports" ADD CONSTRAINT "product_sports_sport_id_fkey" FOREIGN KEY ("sport_id") REFERENCES "sports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "colorways" ADD CONSTRAINT "colorways_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_colorway_id_fkey" FOREIGN KEY ("colorway_id") REFERENCES "colorways"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skus" ADD CONSTRAINT "skus_colorway_id_fkey" FOREIGN KEY ("colorway_id") REFERENCES "colorways"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Ràng buộc và index Prisma không biểu diễn được: docs/04-database.md mục 3.1 và 4.
-- ---------------------------------------------------------------------------

-- BR-03: tồn kho không bao giờ âm, kể cả khi code có lỗi.
ALTER TABLE "skus" ADD CONSTRAINT "skus_stock_non_negative" CHECK ("stock" >= 0);
ALTER TABLE "skus" ADD CONSTRAINT "skus_version_non_negative" CHECK ("version" >= 0);

-- BR-01, BR-02: giá là số nguyên dương; giá sale nhỏ hơn giá gốc.
ALTER TABLE "colorways" ADD CONSTRAINT "colorways_price_positive" CHECK ("price" > 0);
ALTER TABLE "colorways" ADD CONSTRAINT "colorways_sale_price_valid"
  CHECK ("sale_price" IS NULL OR ("sale_price" > 0 AND "sale_price" < "price"));

-- Mỗi phối màu có ít nhất một màu, để lọc theo màu luôn tìm thấy nó.
ALTER TABLE "colorways" ADD CONSTRAINT "colorways_colors_not_empty" CHECK (cardinality("colors") >= 1);

-- Lọc theo danh mục và giới tính, chỉ sản phẩm đang bán.
CREATE INDEX "products_category_id_gender_active_idx" ON "products" ("category_id", "gender") WHERE "is_active";

-- FR-CAT-04: lọc size còn hàng.
CREATE INDEX "skus_size_colorway_id_in_stock_idx" ON "skus" ("size", "colorway_id") WHERE "stock" > 0;
