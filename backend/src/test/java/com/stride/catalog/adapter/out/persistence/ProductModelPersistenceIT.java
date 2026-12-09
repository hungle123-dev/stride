package com.stride.catalog.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.stride.TestcontainersConfiguration;
import com.stride.catalog.application.port.in.result.AdminProductResult;
import com.stride.catalog.application.port.out.AdminProductReadModel;
import com.stride.catalog.domain.model.product.Gender;
import com.stride.catalog.domain.model.product.ProductClassification;
import com.stride.catalog.domain.model.product.ProductLine;
import com.stride.catalog.domain.model.product.ProductModel;
import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.catalog.domain.model.product.ProductModelRepository;
import com.stride.catalog.domain.model.product.ProductType;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/**
 * JPA write adapter and JDBC read model against the real Flyway schema. Each test rolls back, so it never commits:
 * Hibernate only sends the INSERT when it flushes, hence the explicit flush before reading with JDBC in the same
 * transaction. In the application the use case commits first, so reads see the row.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class ProductModelPersistenceIT {

    private static final ProductClassification RUNNING_FOR_WOMEN =
            new ProductClassification(ProductLine.PERFORMANCE, Gender.WOMEN, ProductType.SHOES);

    @Autowired
    private ProductModelRepository products;

    @Autowired
    private AdminProductReadModel readModel;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private EntityManager entityManager;

    @Test
    void savedProductReadsBackUnchanged() {
        ProductModel product = ProductModel.createDraft(
                ProductModelId.random(),
                "Adizero Evo SL",
                RUNNING_FOR_WOMEN,
                Instant.parse("2026-12-10T08:30:00.123456Z"));

        products.save(product);
        entityManager.flush();

        assertThat(readModel.findById(product.id())).contains(AdminProductResult.from(product));
    }

    @Test
    void newRowStartsAtVersionZero() {
        ProductModel product = ProductModel.createDraft(
                ProductModelId.random(), "Ultraboost 5", RUNNING_FOR_WOMEN, Instant.parse("2026-12-10T08:30:00Z"));

        products.save(product);
        entityManager.flush();

        assertThat(jdbc.sql("SELECT version FROM catalog.product_model WHERE id = :id")
                        .param("id", product.id().value())
                        .query(Long.class)
                        .single())
                .isZero();
    }

    @Test
    void unknownIdReadsAsEmpty() {
        assertThat(readModel.findById(ProductModelId.random())).isEmpty();
    }
}
