package com.smartcart.layout.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Customer-facing layout view — mirrors @smartcart/types StoreLayout.
 * Aisle/shelf codes are included so the store editor can rebuild
 * LayoutDocumentRequest payloads without a second lookup.
 */
public record LayoutViewResponse(
        UUID id,
        UUID storeId,
        String name,
        Dimensions dimensions,
        List<AisleView> aisles,
        List<ShelfView> shelves,
        List<PointOfInterest> pointsOfInterest,
        int version,
        boolean published,
        Instant createdAt,
        Instant updatedAt
) {
    public record Dimensions(double width, double depth) {
    }

    public record AisleView(UUID id, String aisleCode, String name, String orientation,
                            double offset, double length) {
    }

    public record ShelfView(UUID id, String shelfCode, UUID aisleId, String aisleCode,
                            double positionAlong, String facing, List<String> productIds,
                            String name) {
    }

    public record PointOfInterest(String id, String name, Position position, String kind) {
        public record Position(double x, double y) {
        }
    }
}
