package com.smartcart.order.dto;

import com.smartcart.order.OrderItem;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;

public record OrderItemResponse(
        UUID id,
        UUID productId,
        String productName,
        BigDecimal unitPrice,
        int quantity,
        BigDecimal lineTotal,
        long unitPriceMinor,
        long lineTotalMinor
) {
    public static OrderItemResponse from(OrderItem item) {
        return new OrderItemResponse(item.getId(),
                item.getProduct() != null ? item.getProduct().getId() : null,
                item.getProductNameSnapshot(), item.getUnitPriceSnapshot(),
                item.getQuantity(), item.getLineTotal(),
                toMinor(item.getUnitPriceSnapshot()), toMinor(item.getLineTotal()));
    }

    private static long toMinor(BigDecimal v) {
        return v.movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValueExact();
    }
}
