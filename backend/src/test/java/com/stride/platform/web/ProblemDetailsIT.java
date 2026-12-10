package com.stride.platform.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.stride.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** Framework errors use the same Problem Details shape as business errors (API-GUIDELINES §4). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ProblemDetailsIT {

    @Autowired
    private MockMvc mvc;

    @Test
    void unknownUrlIsProblemWithStableCodeAndTraceId() throws Exception {
        mvc.perform(get("/api/v1/khong-ton-tai").header(RequestIdFilter.HEADER, "trace-12345678"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("NOT_FOUND"))
                .andExpect(jsonPath("$.traceId").value("trace-12345678"));
    }

    @Test
    void wrongMethodIsProblemWithStableCode() throws Exception {
        mvc.perform(post("/api/v1/categories/tree"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
    }

    @Test
    void frameworkErrorsHaveAVietnameseTitleLikeModuleErrors() throws Exception {
        mvc.perform(get("/api/v1/khong-ton-tai"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Không tìm thấy"));
    }
}
