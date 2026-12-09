package com.stride.catalog.application.port.in;

import com.stride.catalog.domain.model.product.ProductClassification;
import java.util.Objects;

/** Input of {@code CreateDraftProductService}: what the admin typed (ADM-01). */
public record CreateDraftProductCommand(String name, ProductClassification classification) {

    public CreateDraftProductCommand {
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(classification, "classification");
    }
}
