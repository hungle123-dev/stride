package com.stride.catalog.application.service;

import com.stride.catalog.domain.model.product.ProductModel;
import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.catalog.domain.model.product.ProductModelRepository;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/** Fake of the port for use case tests: checks behaviour, not calls (TESTING-STRATEGY §1). */
final class InMemoryProductModelRepository implements ProductModelRepository {

    private final Map<ProductModelId, ProductModel> stored = new LinkedHashMap<>();

    @Override
    public void save(ProductModel product) {
        stored.put(product.id(), product);
    }

    Optional<ProductModel> find(ProductModelId id) {
        return Optional.ofNullable(stored.get(id));
    }

    int size() {
        return stored.size();
    }
}
