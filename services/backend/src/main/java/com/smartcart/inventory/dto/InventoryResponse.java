package com.smartcart.inventory.dto;

import com.smartcart.inventory.Inventory;

import java.time.Instant;
import java.util.UUID;

public record InventoryResponse(
        UUID id,
        UUID storeId,
        String storeName,
        String storeCode,
        UUID productId,
        String productName,
        String sku,
        int availableQuantity,
        int reservedQuantity,
        int reorderLevel,
        boolean lowStock,
        Instant updatedAt
) {
    public static InventoryResponse from(Inventory i) {
        return new InventoryResponse(
                i.getId(),
                i.getStore() != null ? i.getStore().getId() : null,
                i.getStore() != null ? i.getStore().getStoreName() : null,
                i.getStore() != null ? i.getStore().getStoreCode() : null,
                i.getProduct() != null ? i.getProduct().getId() : null,
                i.getProduct() != null ? i.getProduct().getProductName() : null,
                i.getProduct() != null ? i.getProduct().getSku() : null,
                i.getAvailableQuantity(), i.getReservedQuantity(), i.getReorderLevel(),
                i.getAvailableQuantity() <= i.getReorderLevel(), i.getUpdatedAt());
    }
}
