package com.smartcart.trolley.dto;

import com.smartcart.trolley.TrolleyStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record TrolleyRequest(
        @NotBlank @Size(max = 40) String trolleyCode,
        @NotNull UUID storeId,
        TrolleyStatus status,
        @Size(max = 120) String hardwareIdentifier
) {
}
