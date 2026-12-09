package com.stride.catalog.domain.model.product;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ProductModelTest {

    private static final ProductModelId ID =
            new ProductModelId(UUID.fromString("0193a5c2-7d4e-7b1a-9f3e-2c8d4b6a1e90"));
    private static final ProductClassification SHOES_FOR_EVERYONE =
            new ProductClassification(ProductLine.ORIGINALS, Gender.UNISEX, ProductType.SHOES);
    private static final Instant NOW = Instant.parse("2026-12-10T08:30:00Z");

    @Test
    void newProductStartsAsDraft() {
        ProductModel product = ProductModel.createDraft(ID, "Samba OG", SHOES_FOR_EVERYONE, NOW);

        assertThat(product.status()).isEqualTo(ProductStatus.DRAFT);
    }

    @Test
    void draftKeepsWhatTheAdminEntered() {
        ProductModel product = ProductModel.createDraft(ID, "Samba OG", SHOES_FOR_EVERYONE, NOW);

        assertThat(product.id()).isEqualTo(ID);
        assertThat(product.name()).isEqualTo("Samba OG");
        assertThat(product.classification()).isEqualTo(SHOES_FOR_EVERYONE);
        assertThat(product.createdAt()).isEqualTo(NOW);
    }

    @Test
    void nameIsStrippedOfSurroundingSpaces() {
        ProductModel product = ProductModel.createDraft(ID, "  Samba OG \t", SHOES_FOR_EVERYONE, NOW);

        assertThat(product.name()).isEqualTo("Samba OG");
    }

    @Test
    void blankNameIsRejected() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> ProductModel.createDraft(ID, "   ", SHOES_FOR_EVERYONE, NOW))
                .withMessageContaining("name");
    }

    @Test
    void nameLongerThanTheLimitIsRejected() {
        String tooLong = "x".repeat(ProductModel.MAX_NAME_LENGTH + 1);

        assertThatIllegalArgumentException()
                .isThrownBy(() -> ProductModel.createDraft(ID, tooLong, SHOES_FOR_EVERYONE, NOW))
                .withMessageContaining("name");
    }

    @Test
    void nameAtTheLimitIsAccepted() {
        String atLimit = "x".repeat(ProductModel.MAX_NAME_LENGTH);

        assertThat(ProductModel.createDraft(ID, atLimit, SHOES_FOR_EVERYONE, NOW)
                        .name())
                .hasSize(ProductModel.MAX_NAME_LENGTH);
    }

    @Test
    void missingPartsAreProgrammingErrors() {
        assertThatNullPointerException()
                .isThrownBy(() -> ProductModel.createDraft(null, "Samba OG", SHOES_FOR_EVERYONE, NOW));
        assertThatNullPointerException().isThrownBy(() -> ProductModel.createDraft(ID, null, SHOES_FOR_EVERYONE, NOW));
        assertThatNullPointerException().isThrownBy(() -> ProductModel.createDraft(ID, "Samba OG", null, NOW));
        assertThatNullPointerException()
                .isThrownBy(() -> ProductModel.createDraft(ID, "Samba OG", SHOES_FOR_EVERYONE, null));
    }

    @Test
    void productsWithTheSameIdAreTheSameProduct() {
        ProductModel first = ProductModel.createDraft(ID, "Samba OG", SHOES_FOR_EVERYONE, NOW);
        ProductModel renamed = ProductModel.createDraft(ID, "Samba", SHOES_FOR_EVERYONE, NOW.plusSeconds(1));
        ProductModel other = ProductModel.createDraft(ProductModelId.random(), "Samba OG", SHOES_FOR_EVERYONE, NOW);

        assertThat(first).isEqualTo(renamed).hasSameHashCodeAs(renamed).isNotEqualTo(other);
    }
}
