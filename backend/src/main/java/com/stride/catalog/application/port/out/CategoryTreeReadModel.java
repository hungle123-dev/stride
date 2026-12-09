package com.stride.catalog.application.port.out;

import com.stride.catalog.application.port.in.result.CategoryNodeResult;
import java.util.List;

/**
 * Read side of the category tree (CODE-STRUCTURE §7): returns the visible tree straight as results, without loading
 * aggregates. Tree rules (depth, cycles, unique slugs) are enforced when categories are written (ADM-02, M2).
 */
public interface CategoryTreeReadModel {

    /** Visible categories, nested, siblings ordered by sort order then name. A hidden category hides its subtree. */
    List<CategoryNodeResult> visibleTree();
}
