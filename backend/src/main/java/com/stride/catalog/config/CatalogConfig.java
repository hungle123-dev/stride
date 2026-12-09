package com.stride.catalog.config;

import com.stride.catalog.application.port.out.CategoryTreeReadModel;
import com.stride.catalog.application.service.CategoryQueryService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Wires the framework-free application services of the catalog module. */
@Configuration(proxyBeanMethods = false)
class CatalogConfig {

    @Bean
    CategoryQueryService categoryQueryService(CategoryTreeReadModel readModel) {
        return new CategoryQueryService(readModel);
    }
}
