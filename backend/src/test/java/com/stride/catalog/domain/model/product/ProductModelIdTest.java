package com.stride.catalog.domain.model.product;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;

import org.junit.jupiter.api.Test;

class ProductModelIdTest {

    @Test
    void randomIdsAreDifferent() {
        assertThat(ProductModelId.random()).isNotEqualTo(ProductModelId.random());
    }

    @Test
    void idWithoutValueIsRejected() {
        assertThatNullPointerException().isThrownBy(() -> new ProductModelId(null));
    }
}
