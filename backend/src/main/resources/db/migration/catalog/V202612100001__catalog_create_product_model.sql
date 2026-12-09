-- ProductModel aggregate root (ADM-01, M2-03a). Articles and sellable units are added in M2-03b.
CREATE TABLE catalog.product_model (
    id           uuid         PRIMARY KEY,
    name         varchar(120) NOT NULL CHECK (btrim(name) <> ''),
    line         varchar(20)  NOT NULL CHECK (line IN ('ORIGINALS', 'PERFORMANCE', 'SPORTSWEAR')),
    gender       varchar(10)  NOT NULL CHECK (gender IN ('MEN', 'WOMEN', 'KIDS', 'UNISEX')),
    product_type varchar(20)  NOT NULL CHECK (product_type IN ('SHOES', 'CLOTHING', 'ACCESSORIES')),
    status       varchar(10)  NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at   timestamptz  NOT NULL,
    version      bigint       NOT NULL -- optimistic locking (JPA @Version)
);
