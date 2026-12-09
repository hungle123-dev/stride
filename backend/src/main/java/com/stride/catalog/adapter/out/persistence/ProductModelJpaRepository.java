package com.stride.catalog.adapter.out.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Spring Data repository of the storage model; only the adapter below uses it. */
interface ProductModelJpaRepository extends JpaRepository<ProductModelJpaEntity, UUID> {}
