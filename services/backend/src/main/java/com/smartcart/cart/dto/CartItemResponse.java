package com.smartcart.cart.dto;

import com.smartcart.cart.CartItem;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;

public record CartItemResponse(
        UUID id,
        UUID productId,
        String productName,
        String sku,
        String barcode,
        String imageUrl,
        UUID categoryId,
        String categoryName,
        int quantity,
        BigDecimal unitPrice,
        BigDecimal lineTotal,
        long unitPriceMinor,
        long lineTotalMinor
) {
    public static CartItemResponse from(CartItem item) {
        var p = item.getProduct();
        BigDecimal unit = p.getDiscountPrice() != null ? p.getDiscountPrice() : p.getPrice();
        BigDecimal line = unit.multiply(BigDecimal.valueOf(item.getQuantity()));
        return new CartItemResponse(
                item.getId(), p.getId(), p.getProductName(), p.getSku(), p.getBarcode(),
                p.getImageUrl(),
                p.getCategory() != null ? p.getCategory().getId() : null,
                p.getCategory() != null ? p.getCategory().getName() : null,
                item.getQuantity(), unit, line, toMinor(unit), toMinor(line));
    }

    private static long toMinor(BigDecimal v) {
        return v.movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValueExact();
    }
}
