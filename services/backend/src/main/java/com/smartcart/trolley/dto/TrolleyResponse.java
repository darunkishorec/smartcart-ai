package com.smartcart.trolley.dto;

import com.smartcart.trolley.Trolley;

import java.time.Instant;
import java.util.UUID;

public record TrolleyResponse(
        UUID id,
        String trolleyCode,
        UUID storeId,
        String storeName,
        String status,
        String hardwareIdentifier,
        Instant lastSeenAt,
        Double positionX,
        Double positionY,
        Double positionZ,
        Double heading,
        String movementStatus,
        Instant positionUpdatedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static TrolleyResponse from(Trolley t) {
        return new TrolleyResponse(
                t.getId(), t.getTrolleyCode(),
                t.getStore() != null ? t.getStore().getId() : null,
                t.getStore() != null ? t.getStore().getStoreName() : null,
                t.getStatus().name(), t.getHardwareIdentifier(), t.getLastSeenAt(),
                t.getPositionX(), t.getPositionY(), t.getPositionZ(),
                t.getHeading(), t.getMovementStatus(), t.getPositionUpdatedAt(),
                t.getCreatedAt(), t.getUpdatedAt());
    }
}
