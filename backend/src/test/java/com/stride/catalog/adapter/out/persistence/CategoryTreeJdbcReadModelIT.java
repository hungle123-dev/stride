package com.stride.catalog.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.stride.TestcontainersConfiguration;
import com.stride.catalog.application.port.in.result.CategoryNodeResult;
import com.stride.catalog.application.port.out.CategoryTreeReadModel;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Runs the flat SQL and the in-memory nesting on real PostgreSQL. Each test rolls back, so the seed stays untouched. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class CategoryTreeJdbcReadModelIT {

    private static final UUID MEN = UUID.fromString("156b63d7-98e7-56c8-a7a8-e670090b7bc1");

    @Autowired
    private CategoryTreeReadModel readModel;

    @Autowired
    private JdbcClient jdbc;

    @Test
    @DisplayName("[NAV-04] siblings follow sort order and every node carries its full path")
    void visibleTreeOrdersSiblingsAndBuildsPaths() {
        CategoryNodeResult men = readModel.visibleTree().getFirst();

        assertThat(men.path()).isEqualTo("nam");
        assertThat(men.children())
                .extracting(CategoryNodeResult::path)
                .containsExactly("nam/moi-ra-mat", "nam/giay", "nam/quan-ao", "nam/phu-kien");
    }

    @Test
    @DisplayName("[NAV-05] hiding a category hides its whole subtree")
    void visibleTreeSkipsHiddenSubtrees() {
        UUID hidden = insert(MEN, "an-tam", false);
        insert(hidden, "con-cua-an-tam", true);

        List<String> paths = flatten(readModel.visibleTree());

        assertThat(paths).noneMatch(path -> path.contains("an-tam"));
    }

    private UUID insert(UUID parentId, String slug, boolean visible) {
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO catalog.category (id, parent_id, slug, name, sort_order, visible) "
                        + "VALUES (:id, :parent, :slug, :slug, 99, :visible)")
                .param("id", id)
                .param("parent", parentId)
                .param("slug", slug)
                .param("visible", visible)
                .update();
        return id;
    }

    private static List<String> flatten(List<CategoryNodeResult> nodes) {
        return nodes.stream()
                .flatMap(node -> java.util.stream.Stream.concat(
                        java.util.stream.Stream.of(node.path()), flatten(node.children()).stream()))
                .toList();
    }
}
