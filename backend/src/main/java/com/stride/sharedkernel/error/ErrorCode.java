package com.stride.sharedkernel.error;

/** One enum per module implements this. {@link #code()} is stable: clients branch on it, never on the message. */
public interface ErrorCode {

    /** UPPER_SNAKE, prefixed with the module, for example CATALOG_PRODUCT_NOT_FOUND. */
    String code();

    /** Short title, safe to show to users (Vietnamese). */
    String message();

    ErrorCategory category();
}
