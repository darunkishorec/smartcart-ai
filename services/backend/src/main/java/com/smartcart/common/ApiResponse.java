package com.smartcart.common;

import java.time.Instant;
import java.util.Map;

/**
 * Standard API envelope: { success, message, data, timestamp }.
 */
public record ApiResponse<T>(
        boolean success,
        String message,
        T data,
        Instant timestamp
) {
    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(true, "OK", data, Instant.now());
    }

    public static <T> ApiResponse<T> ok(String message, T data) {
        return new ApiResponse<>(true, message, data, Instant.now());
    }

    public static ApiResponse<Void> ok(String message) {
        return new ApiResponse<>(true, message, null, Instant.now());
    }

    /** Paginated payload kept inside the standard envelope. */
    public static <T> ApiResponse<Map<String, Object>> page(org.springframework.data.domain.Page<T> page, String message) {
        Map<String, Object> body = Map.of(
                "content", page.getContent(),
                "page", page.getNumber(),
                "size", page.getSize(),
                "totalElements", page.getTotalElements(),
                "totalPages", page.getTotalPages()
        );
        return new ApiResponse<>(true, message, body, Instant.now());
    }
}
