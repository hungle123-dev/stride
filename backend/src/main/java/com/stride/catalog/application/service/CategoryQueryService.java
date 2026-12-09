package com.stride.catalog.application.service;

import com.stride.catalog.application.port.in.result.CategoryNodeResult;
import com.stride.catalog.application.port.out.CategoryTreeReadModel;
import java.util.List;
import java.util.Objects;

/**
 * Read use cases of the category tree. A concrete class, not an interface: it has one implementation and the web adapter
 * depending on it already points inwards (G3.07 §4.4). Plain Java; registered as a bean in {@code CatalogConfig}.
 */
public final class CategoryQueryService {

    private final CategoryTreeReadModel readModel;

    public CategoryQueryService(CategoryTreeReadModel readModel) {
        this.readModel = Objects.requireNonNull(readModel, "readModel");
    }

    /** Visible categories as a tree, ready for the mega menu (NAV-03, NAV-04). */
    public List<CategoryNodeResult> visibleTree() {
        return readModel.visibleTree();
    }
}
