package com.smartcart.layout.dto;

import com.smartcart.layout.Aisle;
import com.smartcart.layout.AisleOrientation;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record AisleRequest(
        @NotBlank @Size(max = 40) String aisleCode,
        @NotBlank @Size(max = 160) String name,
        @NotNull AisleOrientation orientation,
        @DecimalMin("0") Double offset,
        @DecimalMin("0") Double length
) {
    public void applyTo(Aisle a) {
        a.setAisleCode(aisleCode.trim());
        a.setName(name.trim());
        a.setOrientation(orientation);
        a.setOffset(offset != null ? offset : 0);
        a.setLength(length != null ? length : 0);
    }
}
