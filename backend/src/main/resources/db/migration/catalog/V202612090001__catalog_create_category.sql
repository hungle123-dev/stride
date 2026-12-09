CREATE SCHEMA IF NOT EXISTS catalog;

CREATE TABLE catalog.category (
    id         uuid        PRIMARY KEY,
    parent_id  uuid        REFERENCES catalog.category (id),
    slug       varchar(60) NOT NULL,
    name       varchar(80) NOT NULL,
    sort_order integer     NOT NULL DEFAULT 0,
    visible    boolean     NOT NULL DEFAULT true,
    version    bigint      NOT NULL DEFAULT 0,
    CONSTRAINT category_not_own_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

-- Slugs are unique among siblings; NULLS NOT DISTINCT makes this hold for roots too (PostgreSQL 15+).
CREATE UNIQUE INDEX category_sibling_slug_uq ON catalog.category (parent_id, slug) NULLS NOT DISTINCT;
CREATE INDEX category_parent_idx ON catalog.category (parent_id);
