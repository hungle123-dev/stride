package com.stride.platform.web;

/**
 * Success envelope: {@code {"data": ...}} (API-GUIDELINES §3).
 *
 * @param data payload
 * @param <T> payload type
 */
public record ApiResponse<T>(T data) {

    public static <T> ApiResponse<T> of(T data) {
        return new ApiResponse<>(data);
    }
}
