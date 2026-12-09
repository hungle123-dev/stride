package com.stride.catalog.adapter.in.web;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.stride.TestcontainersConfiguration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/** Whole slice on a real database: Flyway migrations + seed → JPA adapter → service → controller → JSON. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CategoryControllerIT {

    @Autowired
    private MockMvc mvc;

    @Test
    @DisplayName("[NAV-03] the menu has the six main entries in order")
    void treeReturnsMainMenuInOrder() throws Exception {
        mvc.perform(get("/api/v1/categories/tree"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("max-age=60")))
                .andExpect(jsonPath("$.data[*].name")
                        .value(contains("Nam", "Nữ", "Trẻ em", "Thể thao", "Các nhãn hiệu", "Outlet")));
    }

    @Test
    @DisplayName("[NAV-04] the mega menu goes Nam → Giày → Chạy bộ with URL paths")
    void treeContainsNestedPaths() throws Exception {
        mvc.perform(get("/api/v1/categories/tree"))
                .andExpect(jsonPath("$.data[0].children[*].name")
                        .value(contains("Mới ra mắt", "Giày", "Quần áo", "Phụ kiện")))
                .andExpect(jsonPath("$.data[0].children[1].children[2].path").value("nam/giay/chay-bo"));
    }

    @Test
    void everyResponseCarriesARequestId() throws Exception {
        mvc.perform(get("/api/v1/categories/tree").header("X-Request-Id", "abc12345-from-nginx"))
                .andExpect(header().string("X-Request-Id", "abc12345-from-nginx"));
    }
}
