package com.stride.catalog.domain.model.product;

/**
 * Stores ProductModel aggregates, in the language of the domain. Owned by the domain, implemented by the persistence
 * adapter, so the domain never depends on JPA (G3.07 §3.4). Reads for screens go through read models instead.
 */
public interface ProductModelRepository {

    void save(ProductModel product);
}
