package com.smartcart.order.dto;

import com.smartcart.order.Order;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OrderResponse(
        UUID id,
        String orderNumber,
        UUID sessionId,
        UUID customerId,
        UUID storeId,
        String storeName,
        BigDecimal subtotal,
        BigDecimal discount,
        BigDecimal tax,
        BigDecimal total,
        long totalMinor,
        String currency,
        String status,
        List<OrderItemResponse> items,
        Instant createdAt
) {
    public static OrderResponse from(Order o) {
        List<OrderItemResponse> items = o.getItems() == null ? List.of()
                : o.getItems().stream().map(OrderItemResponse::from).toList();
        return new OrderResponse(o.getId(), o.getOrderNumber(),
                o.getShoppingSession() != null ? o.getShoppingSession().getId() : null,
                o.getCustomer() != null ? o.getCustomer().getId() : null,
                o.getStore() != null ? o.getStore().getId() : null,
                o.getStore() != null ? o.getStore().getStoreName() : null,
                o.getSubtotal(), o.getDiscount(), o.getTax(), o.getTotal(),
                o.getTotal().movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValueExact(),
                "INR", o.getStatus().name(), items, o.getCreatedAt());
    }
}
