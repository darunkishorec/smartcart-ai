package com.smartcart.layout.dto;

import com.smartcart.layout.Shelf;
import com.smartcart.layout.ShelfFacing;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ShelfRequest(
        @NotBlank @Size(max = 40) String shelfCode,
        @Size(max = 160) String name,
        @DecimalMin("0") Double positionAlong,
        @NotNull ShelfFacing facing
) {
    public void applyTo(Shelf s) {
        s.setShelfCode(shelfCode.trim());
        s.setName(name);
        s.setPositionAlong(positionAlong != null ? positionAlong : 0);
        s.setFacing(facing);
    }
}
