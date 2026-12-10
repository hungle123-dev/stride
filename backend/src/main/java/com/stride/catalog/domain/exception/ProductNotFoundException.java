package com.stride.catalog.domain.exception;

import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.sharedkernel.error.DomainException;

/** No product with this id. */
public final class ProductNotFoundException extends DomainException {

    public ProductNotFoundException(ProductModelId id) {
        super(CatalogErrorCode.PRODUCT_NOT_FOUND, "Không có sản phẩm " + id.value());
    }
}
