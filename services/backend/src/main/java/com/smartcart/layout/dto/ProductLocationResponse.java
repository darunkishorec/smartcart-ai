package com.smartcart.layout.dto;

import com.smartcart.layout.ProductLocation;
import com.smartcart.layout.Shelf;

import java.util.UUID;

public record ProductLocationResponse(
        UUID id, UUID productId, String productName, UUID shelfId, UUID aisleId,
        UUID layoutId, int shelfPosition,
        Double positionX, Double positionY, Double positionZ
) {
    public static ProductLocationResponse from(ProductLocation pl) {
        Shelf shelf = pl.getShelf();
        return new ProductLocationResponse(pl.getId(),
                pl.getProduct() != null ? pl.getProduct().getId() : null,
                pl.getProduct() != null ? pl.getProduct().getProductName() : null,
                shelf != null ? shelf.getId() : null,
                shelf != null && shelf.getAisle() != null ? shelf.getAisle().getId() : null,
                shelf != null && shelf.getAisle() != null && shelf.getAisle().getLayout() != null
                        ? shelf.getAisle().getLayout().getId() : null,
                pl.getShelfPosition(), pl.getPositionX(), pl.getPositionY(), pl.getPositionZ());
    }
}
