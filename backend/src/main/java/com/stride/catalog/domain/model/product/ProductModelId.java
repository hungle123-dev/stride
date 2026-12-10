package com.stride.catalog.domain.model.product;

import java.util.Objects;
import java.util.UUID;

/** Identity of a ProductModel. A type of its own, so it cannot be mixed up with another id (G3.09 §8.2). */
public record ProductModelId(UUID value) {

    public ProductModelId {
        Objects.requireNonNull(value, "value");
    }

    /** A new random id (UUIDv4). Sortable UUIDv7 is reconsidered with the performance work of M2.6. */
    public static ProductModelId random() {
        return new ProductModelId(UUID.randomUUID());
    }
}
