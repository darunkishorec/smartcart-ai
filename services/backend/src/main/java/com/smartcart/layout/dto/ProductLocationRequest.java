package com.smartcart.layout.dto;

import com.smartcart.layout.ProductLocation;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ProductLocationRequest(
        @NotNull UUID shelfId,
        @NotNull @Min(0) Integer shelfPosition,
        Double positionX,
        Double positionY,
        Double positionZ
) {
}
