package com.stride.catalog.domain.model.product;

import java.time.Instant;
import java.util.Objects;

/**
 * Aggregate root of the catalog: one shoe or garment model (Samba OG). Articles (colourways) and sellable units are
 * added in M2-03b; publishing in M2-04. Plain Java: no Spring, no JPA (CODE-STRUCTURE §3).
 */
public final class ProductModel {

    /** Same limit as the API contract and the product_model.name column. */
    public static final int MAX_NAME_LENGTH = 120;

    private final ProductModelId id;
    private final String name;
    private final ProductClassification classification;
    private final ProductStatus status;
    private final Instant createdAt;

    private ProductModel(
            ProductModelId id,
            String name,
            ProductClassification classification,
            ProductStatus status,
            Instant createdAt) {
        this.id = id;
        this.name = name;
        this.classification = classification;
        this.status = status;
        this.createdAt = createdAt;
    }

    /**
     * A new product, not yet for sale. {@code now} is passed in, never read from a clock here, so the result depends on
     * the input only (G3.09 §8.1). The web adapter has already validated the name, so a bad one is a programming error.
     */
    public static ProductModel createDraft(
            ProductModelId id, String name, ProductClassification classification, Instant now) {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(classification, "classification");
        Objects.requireNonNull(now, "now");
        return new ProductModel(id, validName(name), classification, ProductStatus.DRAFT, now);
    }

    private static String validName(String name) {
        String stripped = Objects.requireNonNull(name, "name").strip();
        if (stripped.isEmpty() || stripped.length() > MAX_NAME_LENGTH) {
            throw new IllegalArgumentException("name must have 1.." + MAX_NAME_LENGTH + " characters, got " + name);
        }
        return stripped;
    }

    public ProductModelId id() {
        return id;
    }

    public String name() {
        return name;
    }

    public ProductClassification classification() {
        return classification;
    }

    public ProductStatus status() {
        return status;
    }

    public Instant createdAt() {
        return createdAt;
    }

    /** An entity is itself because of its identity, not its current values (G3.09 §3). */
    @Override
    public boolean equals(Object other) {
        return other instanceof ProductModel product && id.equals(product.id);
    }

    @Override
    public int hashCode() {
        return id.hashCode();
    }
}
