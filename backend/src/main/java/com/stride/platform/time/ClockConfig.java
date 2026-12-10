package com.stride.platform.time;

import java.time.Clock;
import java.time.Duration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The one real clock of the application; use cases get it injected and tests pass a fixed one (G3.09 §8.1). */
@Configuration(proxyBeanMethods = false)
class ClockConfig {

    /**
     * UTC, ticking in microseconds: PostgreSQL timestamptz keeps microseconds, so an Instant read back from the database
     * equals the one the use case returned when it was created.
     */
    @Bean
    Clock clock() {
        return Clock.tick(Clock.systemUTC(), Duration.ofNanos(1_000));
    }
}
