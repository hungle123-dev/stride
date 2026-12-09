package com.stride.catalog.domain.model.product;

import java.util.Objects;

/** How a product is classified for browsing and filtering: line, gender and type always travel together. */
public record ProductClassification(ProductLine line, Gender gender, ProductType type) {

    public ProductClassification {
        Objects.requireNonNull(line, "line");
        Objects.requireNonNull(gender, "gender");
        Objects.requireNonNull(type, "type");
    }
}
