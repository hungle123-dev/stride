package com.stride.catalog.adapter.out.persistence;

import com.stride.catalog.domain.model.product.ProductModel;

/** Copies between the aggregate and its row. The reverse direction arrives with the first use case that loads one. */
final class ProductModelPersistenceMapper {

    private ProductModelPersistenceMapper() {}

    /** Copies the state of the aggregate into the row; the row keeps its own {@code @Version}. */
    static void copyToEntity(ProductModel product, ProductModelJpaEntity entity) {
        entity.setId(product.id().value());
        entity.setName(product.name());
        entity.setLine(product.classification().line());
        entity.setGender(product.classification().gender());
        entity.setType(product.classification().type());
        entity.setStatus(product.status());
        entity.setCreatedAt(product.createdAt());
    }
}
