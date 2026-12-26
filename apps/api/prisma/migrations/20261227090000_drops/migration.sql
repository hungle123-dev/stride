CREATE TABLE "drops" (
  "id" UUID NOT NULL,
  "colorway_id" UUID NOT NULL,
  "opens_at" TIMESTAMPTZ NOT NULL,
  "ends_at" TIMESTAMPTZ NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "drops_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "drops_window_check" CHECK ("ends_at" > "opens_at")
);

CREATE INDEX "drops_colorway_id_ends_at_idx" ON "drops" ("colorway_id", "ends_at");

ALTER TABLE "drops" ADD CONSTRAINT "drops_colorway_id_fkey"
  FOREIGN KEY ("colorway_id") REFERENCES "colorways" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "orders" ADD COLUMN "drop_id" UUID;

ALTER TABLE "orders" ADD CONSTRAINT "orders_drop_id_fkey"
  FOREIGN KEY ("drop_id") REFERENCES "drops" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "orders_drop_id_user_id_key" ON "orders" ("drop_id", "user_id");
