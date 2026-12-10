package com.stride.catalog.domain.exception;

import static org.assertj.core.api.Assertions.assertThat;

import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.sharedkernel.error.ErrorCategory;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ProductNotFoundExceptionTest {

    @Test
    void unknownProductIsANotFoundErrorWithAStableCode() {
        UUID id = UUID.fromString("0193a5c2-7d4e-7b1a-9f3e-2c8d4b6a1e90");

        ProductNotFoundException exception = new ProductNotFoundException(new ProductModelId(id));

        assertThat(exception.errorCode().code()).isEqualTo("CATALOG_PRODUCT_NOT_FOUND");
        assertThat(exception.errorCode().category()).isEqualTo(ErrorCategory.NOT_FOUND);
        assertThat(exception.errorCode().message()).isNotBlank();
        assertThat(exception).hasMessageContaining(id.toString());
    }
}
