package com.stride.catalog.config;

import com.stride.catalog.application.port.out.AdminProductReadModel;
import com.stride.catalog.application.port.out.CategoryTreeReadModel;
import com.stride.catalog.application.service.AdminProductQueryService;
import com.stride.catalog.application.service.CategoryQueryService;
import com.stride.catalog.application.service.CreateDraftProductService;
import com.stride.catalog.domain.model.product.ProductModelRepository;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Wires the framework-free application services of the catalog module. */
@Configuration(proxyBeanMethods = false)
class CatalogConfig {

    @Bean
    CategoryQueryService categoryQueryService(CategoryTreeReadModel readModel) {
        return new CategoryQueryService(readModel);
    }

    @Bean
    CreateDraftProductService createDraftProductService(ProductModelRepository products, Clock clock) {
        return new CreateDraftProductService(products, clock);
    }

    @Bean
    AdminProductQueryService adminProductQueryService(AdminProductReadModel readModel) {
        return new AdminProductQueryService(readModel);
    }
}
