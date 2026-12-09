package com.stride.catalog.domain.exception;

import com.stride.sharedkernel.error.ErrorCategory;
import com.stride.sharedkernel.error.ErrorCode;

/** Errors of the catalog module (DOMAIN-MODEL §1). A code is added when the first use case can raise it. */
public enum CatalogErrorCode implements ErrorCode {
    PRODUCT_NOT_FOUND("CATALOG_PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm", ErrorCategory.NOT_FOUND);

    private final String code;
    private final String message;
    private final ErrorCategory category;

    CatalogErrorCode(String code, String message, ErrorCategory category) {
        this.code = code;
        this.message = message;
        this.category = category;
    }

    @Override
    public String code() {
        return code;
    }

    @Override
    public String message() {
        return message;
    }

    @Override
    public ErrorCategory category() {
        return category;
    }
}
