package com.stride.sharedkernel.error;

import java.util.Objects;

/**
 * A business rule the caller can break (unknown product, wrong status…). Programming errors stay
 * IllegalArgumentException. Unchecked, so a transactional use case rolls back when it is thrown (G4.06 §9.1).
 */
public abstract class DomainException extends RuntimeException {

    private final transient ErrorCode errorCode;

    protected DomainException(ErrorCode errorCode, String detail) {
        super(detail == null ? Objects.requireNonNull(errorCode, "errorCode").message() : detail);
        this.errorCode = Objects.requireNonNull(errorCode, "errorCode");
    }

    public ErrorCode errorCode() {
        return errorCode;
    }
}
