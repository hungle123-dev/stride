package com.stride.catalog.adapter.out.persistence;

import com.stride.catalog.domain.model.product.Gender;
import com.stride.catalog.domain.model.product.ProductLine;
import com.stride.catalog.domain.model.product.ProductStatus;
import com.stride.catalog.domain.model.product.ProductType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Storage shape of a ProductModel: one row of catalog.product_model. Not the domain model: the table and the business
 * rules change for different reasons, so they are separate classes joined by {@link ProductModelPersistenceMapper}
 * (CODE-STRUCTURE §5.4).
 */
@Entity
@Table(name = "product_model", schema = "catalog")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ProductModelJpaEntity {

    @Id
    private UUID id;

    private String name;

    @Enumerated(EnumType.STRING)
    private ProductLine line;

    @Enumerated(EnumType.STRING)
    private Gender gender;

    @Enumerated(EnumType.STRING)
    @Column(name = "product_type")
    private ProductType type;

    @Enumerated(EnumType.STRING)
    private ProductStatus status;

    private Instant createdAt;

    /** Null until the first insert, which is how Spring Data knows the row is new although the id is set. */
    @Version
    private Long version;
}
