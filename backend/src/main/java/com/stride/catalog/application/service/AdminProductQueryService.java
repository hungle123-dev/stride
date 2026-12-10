package com.stride.catalog.application.service;

import com.stride.catalog.application.port.in.result.AdminProductResult;
import com.stride.catalog.application.port.out.AdminProductReadModel;
import com.stride.catalog.domain.exception.ProductNotFoundException;
import com.stride.catalog.domain.model.product.ProductModelId;
import java.util.Objects;

/** Read use cases of the admin product screens. */
public final class AdminProductQueryService {

    private final AdminProductReadModel readModel;

    public AdminProductQueryService(AdminProductReadModel readModel) {
        this.readModel = Objects.requireNonNull(readModel, "readModel");
    }

    public AdminProductResult get(ProductModelId id) {
        return readModel.findById(id).orElseThrow(() -> new ProductNotFoundException(id));
    }
}
