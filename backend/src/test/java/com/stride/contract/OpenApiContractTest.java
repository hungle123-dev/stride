package com.stride.contract;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;

/** Proves the contract check catches real drift, against the real docs/api/openapi.yaml (no Spring, no Docker). */
class OpenApiContractTest {

    private static final OpenApiContract CONTRACT = OpenApiContract.load();

    private static final String VALID_TREE = """
            {"data":[{"id":"156b63d7-98e7-56c8-a7a8-e670090b7bc1","slug":"nam","name":"Nam","path":"nam",
              "children":[{"id":"735653c3-521c-5857-89a8-34277a6ba9ee","slug":"giay","name":"Giày",
                "path":"nam/giay","children":[]}]}]}
            """;

    private static final String VALID_PROBLEM = """
            {"type":"https://docs.stride.example/errors/not-found","title":"Không tìm thấy","status":404,
             "code":"NOT_FOUND","traceId":"trace-12345678"}
            """;

    @Test
    void documentedResponseThatMatchesTheSchemaPasses() {
        assertThat(violations("GET", "/api/v1/categories/tree", 200, "application/json", VALID_TREE))
                .isEmpty();
    }

    @Test
    void renamedFieldInNestedNodeIsCaught() {
        String renamed = VALID_TREE.replace("\"name\":\"Giày\"", "\"title\":\"Giày\"");

        assertThat(violations("GET", "/api/v1/categories/tree", 200, "application/json", renamed))
                .anySatisfy(violation -> assertThat(violation).contains("name"));
    }

    @Test
    void invalidUuidIsCaughtBecauseFormatIsAsserted() {
        String badId = VALID_TREE.replace("156b63d7-98e7-56c8-a7a8-e670090b7bc1", "not-a-uuid");

        assertThat(violations("GET", "/api/v1/categories/tree", 200, "application/json", badId))
                .anySatisfy(violation -> assertThat(violation).contains("uuid"));
    }

    @Test
    void statusNotDocumentedForTheOperationIsCaught() {
        assertThat(violations("GET", "/api/v1/categories/tree", 404, "application/problem+json", VALID_PROBLEM))
                .containsExactly("HTTP 404 is not documented for this operation");
    }

    @Test
    void contentTypeNotDocumentedIsCaught() {
        assertThat(violations("GET", "/api/v1/categories/tree", 200, "text/plain", "hello"))
                .singleElement()
                .asString()
                .startsWith("content type text/plain");
    }

    @Test
    void documentedHeaderWithInvalidValueIsCaught() {
        MockHttpServletResponse response = response(200, "application/json", VALID_TREE);
        response.setHeader("X-Request-Id", "short");

        assertThat(CONTRACT.violations("GET", "/api/v1/categories/tree", response))
                .anySatisfy(violation -> assertThat(violation).startsWith("header X-Request-Id"));
    }

    @Test
    void undocumentedPathAnsweringProblemDetailsPasses() {
        assertThat(violations("GET", "/api/v1/khong-ton-tai", 404, "application/problem+json", VALID_PROBLEM))
                .isEmpty();
    }

    @Test
    void undocumentedPathAnsweringPlainJsonErrorIsCaught() {
        assertThat(violations("GET", "/api/v1/khong-ton-tai", 404, "application/json", VALID_PROBLEM))
                .singleElement()
                .asString()
                .startsWith("an error must be application/problem+json");
    }

    @Test
    void undocumentedPathAnsweringProblemWithoutCodeIsCaught() {
        String withoutCode = VALID_PROBLEM.replace("\"code\":\"NOT_FOUND\",", "");

        assertThat(violations("GET", "/api/v1/khong-ton-tai", 404, "application/problem+json", withoutCode))
                .anySatisfy(violation -> assertThat(violation).contains("code"));
    }

    @Test
    void undocumentedOperationAnsweringSuccessIsCaught() {
        assertThat(violations("POST", "/api/v1/categories/tree", 200, "application/json", VALID_TREE))
                .singleElement()
                .asString()
                .contains("not in the spec");
    }

    private static List<String> violations(String method, String uri, int status, String contentType, String body) {
        return CONTRACT.violations(method, uri, response(status, contentType, body));
    }

    private static MockHttpServletResponse response(int status, String contentType, String body) {
        MockHttpServletResponse response = new MockHttpServletResponse();
        response.setStatus(status);
        response.setContentType(contentType);
        response.setCharacterEncoding(StandardCharsets.UTF_8);
        try {
            response.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return response;
    }
}
