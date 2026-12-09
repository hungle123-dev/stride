package com.stride.platform.web;

import com.stride.sharedkernel.error.DomainException;
import com.stride.sharedkernel.error.ErrorCategory;
import com.stride.sharedkernel.error.ErrorCode;
import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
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

    /**
     * Errors raised by the framework rather than by a module: a stable code and a Vietnamese title, like the titles of
     * module errors. Spring's {@code detail} stays as it is: a technical hint for developers (API-GUIDELINES §4).
     */
    private static final Map<Integer, FrameworkError> FRAMEWORK_ERRORS = Map.of(
            400, new FrameworkError("VALIDATION_ERROR", "Dữ liệu không hợp lệ"),
            404, new FrameworkError("NOT_FOUND", "Không tìm thấy"),
            405, new FrameworkError("METHOD_NOT_ALLOWED", "Phương thức không được hỗ trợ"),
            406, new FrameworkError("NOT_ACCEPTABLE", "Không trả được định dạng được yêu cầu"),
            415, new FrameworkError("UNSUPPORTED_MEDIA_TYPE", "Định dạng dữ liệu không được hỗ trợ"));

    private static final FrameworkError OTHER_FRAMEWORK_ERROR =
            new FrameworkError("REQUEST_REJECTED", "Yêu cầu bị từ chối");

    /** ErrorCategory → HTTP: the only place that knows this table (API-GUIDELINES §4). */
    private static final Map<ErrorCategory, HttpStatus> CATEGORY_STATUS = Map.of(
            ErrorCategory.VALIDATION, HttpStatus.BAD_REQUEST,
            ErrorCategory.NOT_FOUND, HttpStatus.NOT_FOUND,
            ErrorCategory.CONFLICT, HttpStatus.CONFLICT,
            ErrorCategory.BUSINESS_RULE, HttpStatus.UNPROCESSABLE_CONTENT);

    /** A business rule the caller broke: status from its category, title and code from its ErrorCode. */
    @ExceptionHandler(DomainException.class)
    ResponseEntity<ProblemDetail> handleDomain(DomainException ex) {
        ErrorCode error = ex.errorCode();
        HttpStatus status = CATEGORY_STATUS.get(error.category());
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, ex.getMessage());
        problem.setTitle(error.message());
        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(withCode(problem, error.code()));
    }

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
            FrameworkError error = FRAMEWORK_ERRORS.getOrDefault(status.value(), OTHER_FRAMEWORK_ERROR);
            problem.setTitle(error.title());
            withCode(problem, error.code());
        }
        return response;
    }

    private record FrameworkError(String code, String title) {}

    private static ProblemDetail withCode(ProblemDetail problem, String code) {
        problem.setType(URI.create(TYPE_BASE + code.toLowerCase(Locale.ROOT).replace('_', '-')));
        problem.setProperty("code", code);
        problem.setProperty("traceId", MDC.get(RequestIdFilter.MDC_KEY));
        return problem;
    }
}
