package com.stride.catalog.application.port.in.result;

import java.util.List;
import java.util.UUID;

/**
 * One node of the category tree as seen from outside the core.
 *
 * @param path slugs from the root joined by {@code /}, for example {@code nam/giay/chay-bo}; unique per category
 */
public record CategoryNodeResult(UUID id, String slug, String name, String path, List<CategoryNodeResult> children) {

    public CategoryNodeResult {
        children = List.copyOf(children);
    }
}
