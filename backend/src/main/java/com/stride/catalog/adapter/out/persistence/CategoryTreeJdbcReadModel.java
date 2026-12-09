package com.stride.catalog.adapter.out.persistence;

import com.stride.catalog.application.port.in.result.CategoryNodeResult;
import com.stride.catalog.application.port.out.CategoryTreeReadModel;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Loads the visible categories with one flat query (the whole tree is ~100 rows) and nests them in memory.
 * Building down from the roots means a hidden category takes its whole subtree with it (NAV-05), and rows that are
 * not reachable from a root are never shown.
 */
@Component
@RequiredArgsConstructor
class CategoryTreeJdbcReadModel implements CategoryTreeReadModel {

    private static final String VISIBLE_CATEGORIES_SQL = """
            SELECT id, parent_id, slug, name
            FROM catalog.category
            WHERE visible
            ORDER BY sort_order, name
            """;

    private final JdbcClient jdbc;

    @Override
    public List<CategoryNodeResult> visibleTree() {
        Map<UUID, List<Row>> childrenOf = new HashMap<>();
        List<Row> roots = new ArrayList<>();
        for (Row row : jdbc.sql(VISIBLE_CATEGORIES_SQL).query(Row.class).list()) {
            if (row.parentId() == null) {
                roots.add(row);
            } else {
                childrenOf
                        .computeIfAbsent(row.parentId(), id -> new ArrayList<>())
                        .add(row);
            }
        }
        return nest(roots, "", childrenOf);
    }

    private static List<CategoryNodeResult> nest(
            List<Row> siblings, String parentPath, Map<UUID, List<Row>> childrenOf) {
        return siblings.stream()
                .map(row -> {
                    String path = parentPath.isEmpty() ? row.slug() : parentPath + "/" + row.slug();
                    List<Row> children = childrenOf.getOrDefault(row.id(), List.of());
                    return new CategoryNodeResult(
                            row.id(), row.slug(), row.name(), path, nest(children, path, childrenOf));
                })
                .toList();
    }

    record Row(UUID id, UUID parentId, String slug, String name) {}
}
