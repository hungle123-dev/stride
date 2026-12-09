package com.stride.sharedkernel.error;

/** What kind of rule was broken. Only platform.web maps it to an HTTP status (API-GUIDELINES §4). */
public enum ErrorCategory {
    VALIDATION,
    NOT_FOUND,
    CONFLICT,
    BUSINESS_RULE
}
