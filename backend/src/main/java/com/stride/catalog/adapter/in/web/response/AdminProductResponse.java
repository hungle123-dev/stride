package com.stride.catalog.adapter.in.web.response;

import com.stride.catalog.application.port.in.result.AdminProductResult;
import com.stride.catalog.domain.model.product.Gender;
import com.stride.catalog.domain.model.product.ProductLine;
import com.stride.catalog.domain.model.product.ProductStatus;
import com.stride.catalog.domain.model.product.ProductType;
import java.time.Instant;
import java.util.UUID;

/** openapi.yaml: AdminProduct. */
public record AdminProductResponse(
        UUID id,
        String name,
        ProductLine line,
        Gender gender,
        ProductType type,
        ProductStatus status,
        Instant createdAt) {

    public static AdminProductResponse from(AdminProductResult result) {
        return new AdminProductResponse(
                result.id(),
                result.name(),
                result.line(),
                result.gender(),
                result.type(),
                result.status(),
                result.createdAt());
    }
}
