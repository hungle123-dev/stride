package com.stride;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * A real PostgreSQL for integration tests (never H2), started ONCE for the whole test JVM (singleton container,
 * G5.03 §6.2).
 *
 * <p>Spring's context cache alone is not enough: every test class whose configuration differs even slightly (one has
 * MockMvc, another does not) gets its own context, and a container declared as a bean would start once per context.
 * The container is therefore a static field, started when this class loads, and is deliberately NOT a Spring bean:
 * Spring would stop a bean container when any context closes ({@code @DirtiesContext}, cache eviction), breaking the
 * other contexts that share it. Ryuk removes the container when the JVM exits.
 *
 * <p>All test classes share one database, so a test must not rely on an empty table: roll back
 * ({@code @Transactional}) or use data of its own (G5.03 §6.1).
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    // fsync=off: the database is thrown away after the run, so skip forcing writes to disk (faster writes in tests).
    private static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer(
                    DockerImageName.parse("postgres:18-alpine"))
            .withCommand("postgres", "-c", "fsync=off");

    static {
        POSTGRES.start();
    }

    @Bean
    DynamicPropertyRegistrar postgresProperties() {
        return registry -> {
            registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
            registry.add("spring.datasource.username", POSTGRES::getUsername);
            registry.add("spring.datasource.password", POSTGRES::getPassword);
        };
    }
}
