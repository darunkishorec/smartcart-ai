package com.smartcart.inventory.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record InventoryRequest(
        @NotNull UUID storeId,
        @NotNull UUID productId,
        @Min(0) Integer availableQuantity,
        @Min(0) Integer reservedQuantity,
        @Min(0) Integer reorderLevel
) {
}
