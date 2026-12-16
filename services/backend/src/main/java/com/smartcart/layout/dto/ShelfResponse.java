package com.smartcart.layout.dto;

import com.smartcart.layout.Shelf;

import java.util.List;
import java.util.UUID;

public record ShelfResponse(UUID id, UUID aisleId, UUID layoutId, String shelfCode, String name,
                            double positionAlong, String facing, double width, double height,
                            double depth, double rotation, List<String> productIds) {
    public static ShelfResponse from(Shelf s, List<String> productIds) {
        return new ShelfResponse(s.getId(), s.getAisle().getId(), s.getAisle().getLayout().getId(),
                s.getShelfCode(), s.getName(), s.getPositionAlong(),
                s.getFacing().name().toLowerCase(),
                s.getWidth(), s.getHeight(), s.getDepth(), s.getRotation(), productIds);
    }
}
