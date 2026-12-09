package com.stride.platform.web;

import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * The only place that turns errors into HTTP (API-GUIDELINES §4). Every error body is RFC 9457 Problem Details with a
 * stable {@code code} and the {@code traceId} of the request, whether it comes from Spring MVC
 * (bad JSON, unknown URL, wrong method…) or from a bug.
 */
@Slf4j
@RestControllerAdvice
public class ProblemDetailsHandler extends ResponseEntityExceptionHandler {

    static final String TYPE_BASE = "https://docs.stride.example/errors/";

    /** Codes for errors raised by the framework rather than by a module. */
    private static final Map<Integer, String> FRAMEWORK_CODES = Map.of(
            400, "VALIDATION_ERROR",
            404, "NOT_FOUND",
            405, "METHOD_NOT_ALLOWED",
            406, "NOT_ACCEPTABLE",
            415, "UNSUPPORTED_MEDIA_TYPE");

    // Business-rule errors (DomainException → 404/409/422) are mapped here once the first module throws one.

    /** Anything unexpected: 500 without internals; the stack trace goes to the log only. */
    @ExceptionHandler(Exception.class)
    ProblemDetail handleUnexpected(Exception ex) {
        log.error("Unexpected error", ex);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR, "Đã có lỗi xảy ra. Vui lòng thử lại sau.");
        problem.setTitle("Lỗi hệ thống");
        return withCode(problem, "INTERNAL_ERROR");
    }

    /** Bean Validation on request bodies: list each invalid field (API-GUIDELINES §4). */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ProblemDetail problem = ex.getBody();
        List<Map<String, String>> invalidParams = ex.getFieldErrors().stream()
                .map(error -> Map.of(
                        "name", error.getField(),
                        "reason", String.valueOf(error.getDefaultMessage())))
                .toList();
        problem.setProperty("invalidParams", invalidParams);
        return handleExceptionInternal(ex, problem, headers, status, request);
    }

    /** Every framework error passes here: add our code and traceId to Spring's Problem Details. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception ex, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        // Spring builds the ProblemDetail inside super (body is often null here), so decorate the result.
        ResponseEntity<Object> response = super.handleExceptionInternal(ex, body, headers, status, request);
        if (response != null && response.getBody() instanceof ProblemDetail problem) {
            withCode(problem, FRAMEWORK_CODES.getOrDefault(status.value(), "REQUEST_REJECTED"));
        }
        return response;
    }

    private static ProblemDetail withCode(ProblemDetail problem, String code) {
        problem.setType(URI.create(TYPE_BASE + code.toLowerCase(Locale.ROOT).replace('_', '-')));
        problem.setProperty("code", code);
        problem.setProperty("traceId", MDC.get(RequestIdFilter.MDC_KEY));
        return problem;
    }
}
