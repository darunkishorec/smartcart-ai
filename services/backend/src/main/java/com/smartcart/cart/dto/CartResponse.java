package com.smartcart.cart.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CartResponse(
        UUID id,
        UUID sessionId,
        String status,
        List<CartItemResponse> items,
        int itemCount,
        BigDecimal subtotal,
        long subtotalMinor,
        String currency,
        Instant updatedAt
) {
}
