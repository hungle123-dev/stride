package com.stride.catalog.application.port.in.result;

import com.stride.catalog.domain.model.product.Gender;
import com.stride.catalog.domain.model.product.ProductLine;
import com.stride.catalog.domain.model.product.ProductModel;
import com.stride.catalog.domain.model.product.ProductStatus;
import com.stride.catalog.domain.model.product.ProductType;
import java.time.Instant;
import java.util.UUID;

/** A product as the admin screens see it. Use cases return this, never the aggregate (CODE-STRUCTURE §3). */
public record AdminProductResult(
        UUID id,
        String name,
        ProductLine line,
        Gender gender,
        ProductType type,
        ProductStatus status,
        Instant createdAt) {

    public static AdminProductResult from(ProductModel product) {
        return new AdminProductResult(
                product.id().value(),
                product.name(),
                product.classification().line(),
                product.classification().gender(),
                product.classification().type(),
                product.status(),
                product.createdAt());
    }
}
