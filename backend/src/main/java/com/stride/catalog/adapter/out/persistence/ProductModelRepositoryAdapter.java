package com.stride.catalog.adapter.out.persistence;

import com.stride.catalog.domain.model.product.ProductModel;
import com.stride.catalog.domain.model.product.ProductModelRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Implements the domain repository with JPA (CODE-STRUCTURE §5.4). */
@Component
@RequiredArgsConstructor
class ProductModelRepositoryAdapter implements ProductModelRepository {

    private final ProductModelJpaRepository jpa;

    @Override
    public void save(ProductModel product) {
        ProductModelJpaEntity entity = jpa.findById(product.id().value()).orElseGet(ProductModelJpaEntity::new);
        ProductModelPersistenceMapper.copyToEntity(product, entity);
        jpa.save(entity);
    }
}
