package com.stride.catalog.application.service;

import com.stride.catalog.application.port.in.CreateDraftProductCommand;
import com.stride.catalog.application.port.in.result.AdminProductResult;
import com.stride.catalog.domain.model.product.ProductModel;
import com.stride.catalog.domain.model.product.ProductModelId;
import com.stride.catalog.domain.model.product.ProductModelRepository;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.util.Objects;

/**
 * Admin creates a product that is not for sale yet (ADM-01). Plain Java, registered in {@code CatalogConfig}; not final
 * because {@code @Transactional} works through a subclass proxy (G4.06 §9.1).
 */
public class CreateDraftProductService {

    private final ProductModelRepository products;
    private final Clock clock;

    public CreateDraftProductService(ProductModelRepository products, Clock clock) {
        this.products = Objects.requireNonNull(products, "products");
        this.clock = Objects.requireNonNull(clock, "clock");
    }

    @Transactional
    public AdminProductResult create(CreateDraftProductCommand command) {
        ProductModel product = ProductModel.createDraft(
                ProductModelId.random(), command.name(), command.classification(), clock.instant());
        products.save(product);
        return AdminProductResult.from(product);
    }
}
