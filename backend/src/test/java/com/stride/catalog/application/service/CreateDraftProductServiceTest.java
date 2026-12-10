package com.stride.catalog.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.stride.catalog.application.port.in.CreateDraftProductCommand;
import com.stride.catalog.application.port.in.result.AdminProductResult;
import com.stride.catalog.domain.model.product.Gender;
import com.stride.catalog.domain.model.product.ProductClassification;
import com.stride.catalog.domain.model.product.ProductLine;
import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.catalog.domain.model.product.ProductStatus;
import com.stride.catalog.domain.model.product.ProductType;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class CreateDraftProductServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-10T08:30:00Z");
    private static final CreateDraftProductCommand SAMBA = new CreateDraftProductCommand(
            "Samba OG", new ProductClassification(ProductLine.ORIGINALS, Gender.UNISEX, ProductType.SHOES));

    private final InMemoryProductModelRepository products = new InMemoryProductModelRepository();
    private final CreateDraftProductService service =
            new CreateDraftProductService(products, Clock.fixed(NOW, ZoneOffset.UTC));

    @Test
    void createdDraftIsStored() {
        AdminProductResult result = service.create(SAMBA);

        assertThat(products.find(new ProductModelId(result.id())))
                .hasValueSatisfying(product -> assertThat(product.name()).isEqualTo("Samba OG"));
    }

    @Test
    void resultDescribesTheNewDraftAtTheClockTime() {
        AdminProductResult result = service.create(SAMBA);

        assertThat(result)
                .extracting(
                        AdminProductResult::name,
                        AdminProductResult::line,
                        AdminProductResult::gender,
                        AdminProductResult::type,
                        AdminProductResult::status,
                        AdminProductResult::createdAt)
                .containsExactly(
                        "Samba OG", ProductLine.ORIGINALS, Gender.UNISEX, ProductType.SHOES, ProductStatus.DRAFT, NOW);
    }

    @Test
    void eachDraftGetsItsOwnId() {
        AdminProductResult first = service.create(SAMBA);
        AdminProductResult second = service.create(SAMBA);

        assertThat(first.id()).isNotEqualTo(second.id());
        assertThat(products.size()).isEqualTo(2);
    }
}
