package com.stride.catalog.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.stride.catalog.application.port.in.result.AdminProductResult;
import com.stride.catalog.domain.exception.ProductNotFoundException;
import com.stride.catalog.domain.model.product.Gender;
import com.stride.catalog.domain.model.product.ProductLine;
import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.catalog.domain.model.product.ProductStatus;
import com.stride.catalog.domain.model.product.ProductType;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class AdminProductQueryServiceTest {

    private static final UUID KNOWN = UUID.fromString("0193a5c2-7d4e-7b1a-9f3e-2c8d4b6a1e90");
    private static final AdminProductResult SAMBA = new AdminProductResult(
            KNOWN,
            "Samba OG",
            ProductLine.ORIGINALS,
            Gender.UNISEX,
            ProductType.SHOES,
            ProductStatus.DRAFT,
            Instant.parse("2026-12-10T08:30:00Z"));

    private final Map<UUID, AdminProductResult> rows = Map.of(KNOWN, SAMBA);
    private final AdminProductQueryService service =
            new AdminProductQueryService(id -> Optional.ofNullable(rows.get(id.value())));

    @Test
    void knownProductIsReturned() {
        assertThat(service.get(new ProductModelId(KNOWN))).isEqualTo(SAMBA);
    }

    @Test
    void unknownProductIsNotFound() {
        assertThatThrownBy(() -> service.get(ProductModelId.random())).isInstanceOf(ProductNotFoundException.class);
    }
}
