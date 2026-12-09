package com.stride.contract;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.MockMvcBuilderCustomizer;
import org.springframework.context.annotation.Bean;

/**
 * Makes every MockMvc request of every test a contract test (G5.04 §7.2), so no test can forget it.
 *
 * <p>Wired through src/test/resources/META-INF/spring/...AutoConfigureMockMvc.imports: Spring Boot adds this
 * configuration to any context that uses {@code @AutoConfigureMockMvc}, with no {@code @Import} in the tests.
 */
@TestConfiguration(proxyBeanMethods = false)
public class OpenApiContractConfiguration {

    private static final OpenApiContract CONTRACT = OpenApiContract.load();

    @Bean
    MockMvcBuilderCustomizer openApiContractCustomizer() {
        return builder -> builder.alwaysExpect(CONTRACT.matchesResponse());
    }
}
