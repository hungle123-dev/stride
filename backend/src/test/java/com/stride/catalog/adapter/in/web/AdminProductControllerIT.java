package com.stride.catalog.adapter.in.web;

import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Whole write and read path on real PostgreSQL: controller → use case → JPA adapter, then JDBC read model. Every
 * response is also checked against openapi.yaml (contract test). Tests create their own products, never assume an empty
 * table (TESTING-STRATEGY §2).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AdminProductControllerIT {

    private static final String SAMBA = """
            {"name": "  Samba OG ", "line": "ORIGINALS", "gender": "UNISEX", "type": "SHOES"}
            """;

    @Autowired
    private MockMvc mvc;

    @Test
    @DisplayName("[ADM-01] admin creates a draft product and gets its URL")
    void createReturnsTheDraftWithItsLocation() throws Exception {
        mvc.perform(post("/api/v1/admin/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(SAMBA))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", matchesPattern(".*/api/v1/admin/products/[0-9a-f-]{36}$")))
                .andExpect(jsonPath("$.data.name").value("Samba OG"))
                .andExpect(jsonPath("$.data.status").value("DRAFT"));
    }

    @Test
    @DisplayName("[ADM-01] the created draft can be read back at its Location")
    void createdDraftCanBeReadAtItsLocation() throws Exception {
        String location = mvc.perform(post("/api/v1/admin/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(SAMBA))
                .andReturn()
                .getResponse()
                .getHeader("Location");

        mvc.perform(get(location))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Samba OG"))
                .andExpect(jsonPath("$.data.line").value("ORIGINALS"))
                .andExpect(jsonPath("$.data.gender").value("UNISEX"))
                .andExpect(jsonPath("$.data.type").value("SHOES"))
                .andExpect(jsonPath("$.data.status").value("DRAFT"));
    }

    @Test
    @DisplayName("[ADM-01] a missing field is a 400 that names the field")
    void missingFieldIsRejectedWithItsName() throws Exception {
        mvc.perform(post("/api/v1/admin/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name": "Samba OG", "gender": "UNISEX", "type": "SHOES"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.invalidParams[0].name").value("line"));
    }

    @Test
    @DisplayName("[ADM-01] an unknown enum value is a 400")
    void unknownLineIsRejected() throws Exception {
        mvc.perform(post("/api/v1/admin/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(SAMBA.replace("ORIGINALS", "VINTAGE")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("[ADM-01] an unknown product is a 404 with the catalog code")
    void unknownProductIsNotFound() throws Exception {
        mvc.perform(get("/api/v1/admin/products/0193a5c2-7d4e-7b1a-9f3e-2c8d4b6a1e90"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CATALOG_PRODUCT_NOT_FOUND"));
    }

    @Test
    @DisplayName("[ADM-01] an id that is not a UUID is a 400")
    void malformedIdIsRejected() throws Exception {
        mvc.perform(get("/api/v1/admin/products/not-a-uuid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
