package com.stride.catalog.adapter.in.web.request;

import com.stride.catalog.application.port.in.CreateDraftProductCommand;
import com.stride.catalog.domain.model.product.Gender;
import com.stride.catalog.domain.model.product.ProductClassification;
import com.stride.catalog.domain.model.product.ProductLine;
import com.stride.catalog.domain.model.product.ProductModel;
import com.stride.catalog.domain.model.product.ProductType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Body of POST /api/v1/admin/products (openapi.yaml: CreateDraftProductRequest). Validated before the use case runs. */
public record CreateDraftProductRequest(
        @NotBlank @Size(max = ProductModel.MAX_NAME_LENGTH) String name,
        @NotNull ProductLine line,
        @NotNull Gender gender,
        @NotNull ProductType type) {

    public CreateDraftProductCommand toCommand() {
        return new CreateDraftProductCommand(name, new ProductClassification(line, gender, type));
    }
}
