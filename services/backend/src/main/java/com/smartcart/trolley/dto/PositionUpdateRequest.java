package com.smartcart.trolley.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PositionUpdateRequest(
        @NotNull Double x,
        @NotNull Double y,
        Double z,
        Double heading,
        @Size(max = 20) String movementStatus
) {
}
