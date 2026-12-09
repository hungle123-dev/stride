package com.stride.catalog.application.port.out;

import com.stride.catalog.application.port.in.result.AdminProductResult;
import com.stride.catalog.domain.model.product.ProductModelId;
import java.util.Optional;

/** Admin reads go straight to SQL and return the result DTO, without loading the aggregate (CQRS, CODE-STRUCTURE §7). */
public interface AdminProductReadModel {

    /** Any status: the admin also sees drafts and archived products. */
    Optional<AdminProductResult> findById(ProductModelId id);
}
