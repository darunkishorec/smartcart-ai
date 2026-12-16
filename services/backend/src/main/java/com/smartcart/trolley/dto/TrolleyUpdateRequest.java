package com.smartcart.trolley.dto;

import com.smartcart.trolley.TrolleyStatus;
import jakarta.validation.constraints.Size;

public record TrolleyUpdateRequest(
        TrolleyStatus status,
        @Size(max = 120) String hardwareIdentifier
) {
}
