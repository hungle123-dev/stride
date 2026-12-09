package com.stride.contract;

import com.networknt.schema.Error;
import com.networknt.schema.Schema;
import com.networknt.schema.SchemaLocation;
import com.networknt.schema.SchemaRegistry;
import com.networknt.schema.SchemaRegistryConfig;
import com.networknt.schema.dialect.Dialects;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultMatcher;
import tools.jackson.core.JsonPointer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.dataformat.yaml.YAMLMapper;

/**
 * Checks a MockMvc response against docs/api/openapi.yaml, the contract written before the code (ADR-0006).
 *
 * <p>Shape only, never values (those belong to the test that sent the request): status is documented, content type is
 * documented, body matches the JSON Schema, documented headers that are present match theirs. A request the spec does
 * not describe (unknown path or method) must still answer with a valid Problem Details, because every error of the API
 * is one (API-GUIDELINES §4).
 */
public final class OpenApiContract {

    /** Maven runs in backend/, so the spec is one level up; the Docker build skips tests and never needs it. */
    static final Path SPEC = Path.of("..", "docs", "api", "openapi.yaml");

    private static final String SPEC_URI = "https://contract.stride.test/openapi.yaml";
    private static final String PROBLEM_POINTER = "/components/schemas/Problem";
    private static final MediaType PROBLEM_JSON = MediaType.APPLICATION_PROBLEM_JSON;
    private static final int MAX_SHOWN = 10;

    private final JsonNode spec;
    private final SchemaRegistry schemas;
    private final String serverPrefix;
    private final JsonMapper json = JsonMapper.shared();

    private OpenApiContract(String yaml) {
        this.spec = new YAMLMapper().readTree(yaml);
        // OpenAPI 3.1 schemas are JSON Schema 2020-12 plus a few OpenAPI keywords: the OAS 3.1 dialect knows both.
        // "format" (uuid, uri) is only an annotation in 2020-12; turning assertions on makes it part of the contract.
        this.schemas = SchemaRegistry.withDefaultDialect(
                Dialects.getOpenApi31(),
                builder -> builder.schemas(Map.of(SPEC_URI, yaml))
                        .schemaRegistryConfig(SchemaRegistryConfig.builder()
                                .formatAssertionsEnabled(true)
                                .build()));
        this.serverPrefix = spec.path("servers").path(0).path("url").asString("");
    }

    /** Reads the spec from disk; the result is immutable and safe to share across tests. */
    public static OpenApiContract load() {
        try {
            return new OpenApiContract(Files.readString(SPEC, StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read the API contract at " + SPEC.toAbsolutePath(), e);
        }
    }

    /** A matcher for {@code MockMvcBuilder.alwaysExpect(...)}: every request in every MockMvc test is checked. */
    public ResultMatcher matchesResponse() {
        return result -> {
            List<String> violations = violations(
                    result.getRequest().getMethod(), result.getRequest().getRequestURI(), result.getResponse());
            if (!violations.isEmpty()) {
                List<String> shown = violations.stream().limit(MAX_SHOWN).toList();
                String more =
                        violations.size() > MAX_SHOWN ? "\n  ... and " + (violations.size() - MAX_SHOWN) + " more" : "";
                throw new AssertionError("Response breaks the API contract (docs/api/openapi.yaml) for "
                        + describe(result) + ":\n  - " + String.join("\n  - ", shown) + more);
            }
        };
    }

    List<String> violations(String method, String requestUri, MockHttpServletResponse response) {
        return findPathPointer(requestUri)
                .map(path -> path + "/" + method.toLowerCase(Locale.ROOT))
                .filter(operation -> !spec.at(operation).isMissingNode())
                .map(operation -> checkDocumented(operation, response))
                .orElseGet(() -> checkUndocumented(response));
    }

    private List<String> checkDocumented(String operation, MockHttpServletResponse response) {
        String status = String.valueOf(response.getStatus());
        JsonNode responses = spec.at(operation + "/responses");
        String key = responses.has(status) ? status : statusRange(status, responses);
        if (key == null) {
            return List.of("HTTP " + status + " is not documented for this operation");
        }
        String responsePointer = resolve(operation + "/responses/" + key);
        List<String> violations = new ArrayList<>(checkHeaders(responsePointer, response));
        violations.addAll(checkBody(responsePointer, response));
        return violations;
    }

    private List<String> checkUndocumented(MockHttpServletResponse response) {
        if (response.getStatus() < 400) {
            return List.of("path and method are not in the spec, yet the status is " + response.getStatus()
                    + ": document the operation first (API-first)");
        }
        if (!isMediaType(response.getContentType(), PROBLEM_JSON)) {
            return List.of("an error must be " + PROBLEM_JSON + ", got " + response.getContentType());
        }
        return validate(PROBLEM_POINTER, body(response));
    }

    private List<String> checkHeaders(String responsePointer, MockHttpServletResponse response) {
        List<String> violations = new ArrayList<>();
        for (Map.Entry<String, JsonNode> header :
                spec.at(responsePointer + "/headers").properties()) {
            String headerPointer = resolve(responsePointer + "/headers/" + escape(header.getKey()));
            String value = response.getHeader(header.getKey());
            if (value == null) {
                if (spec.at(headerPointer + "/required").asBoolean(false)) {
                    violations.add("required header " + header.getKey() + " is missing");
                }
                continue;
            }
            if (!spec.at(headerPointer + "/schema").isMissingNode()) {
                validate(headerPointer + "/schema", json.getNodeFactory().stringNode(value))
                        .forEach(error -> violations.add("header " + header.getKey() + ": " + error));
            }
        }
        return violations;
    }

    private List<String> checkBody(String responsePointer, MockHttpServletResponse response) {
        JsonNode content = spec.at(responsePointer + "/content");
        if (content.isMissingNode()) {
            return response.getContentAsByteArray().length > 0
                    ? List.of("the spec documents no body, but the response has one")
                    : List.of();
        }
        Optional<String> mediaType = content.propertyNames().stream()
                .filter(documented -> isMediaType(response.getContentType(), MediaType.parseMediaType(documented)))
                .findFirst();
        if (mediaType.isEmpty()) {
            return List.of("content type " + response.getContentType() + " is not one of " + content.propertyNames());
        }
        return validate(responsePointer + "/content/" + escape(mediaType.get()) + "/schema", body(response));
    }

    private List<String> validate(String schemaPointer, JsonNode instance) {
        Schema schema = schemas.getSchema(SchemaLocation.of(SPEC_URI + "#" + schemaPointer));
        return schema.validate(instance).stream().map(Error::toString).toList();
    }

    /** Turns /api/v1/categories/tree into the JSON pointer /paths/~1categories~1tree; path templates match a segment. */
    private Optional<String> findPathPointer(String requestUri) {
        if (!requestUri.startsWith(serverPrefix)) {
            return Optional.empty();
        }
        String path = requestUri.substring(serverPrefix.length());
        return spec.path("paths").propertyNames().stream()
                .filter(template -> Pattern.matches(template.replaceAll("\\{[^/}]+}", "[^/]+"), path))
                .findFirst()
                .map(template -> "/paths/" + escape(template));
    }

    /** "404" falls back to "4XX", then "default", as OpenAPI defines. */
    private static String statusRange(String status, JsonNode responses) {
        String range = status.charAt(0) + "XX";
        if (responses.has(range)) {
            return range;
        }
        return responses.has("default") ? "default" : null;
    }

    /** Follows local $ref chains (responses and headers in components) and returns the pointer of the real object. */
    private String resolve(String pointer) {
        String current = pointer;
        JsonNode node = spec.at(current);
        while (node.has("$ref")) {
            String ref = node.get("$ref").asString();
            if (!ref.startsWith("#")) {
                throw new IllegalStateException("Only local $ref is supported, got " + ref);
            }
            current = ref.substring(1);
            node = spec.at(JsonPointer.compile(current));
        }
        return current;
    }

    private JsonNode body(MockHttpServletResponse response) {
        byte[] bytes = response.getContentAsByteArray();
        return bytes.length == 0 ? json.missingNode() : json.readTree(bytes);
    }

    private static boolean isMediaType(String actual, MediaType expected) {
        return actual != null && MediaType.parseMediaType(actual).equalsTypeAndSubtype(expected);
    }

    private static String escape(String token) {
        return token.replace("~", "~0").replace("/", "~1");
    }

    private static String describe(MvcResult result) {
        return result.getRequest().getMethod() + " " + result.getRequest().getRequestURI() + " → HTTP "
                + result.getResponse().getStatus();
    }
}
