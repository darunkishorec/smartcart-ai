package com.smartcart.layout.dto;

import com.smartcart.layout.AisleOrientation;
import com.smartcart.layout.ShelfFacing;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

/**
 * Whole-layout payload used by the store editor (save draft / publish).
 * Aisles are referenced by aisleCode within the same document.
 */
public record LayoutDocumentRequest(
        @NotBlank @Size(max = 160) String layoutName,
        @NotNull @DecimalMin("1") Double width,
        @NotNull @DecimalMin("1") Double length,
        List<LayoutViewResponse.@Valid PointOfInterest> pointsOfInterest,
        List<@Valid AisleInput> aisles,
        List<@Valid ShelfInput> shelves
) {
    public record AisleInput(
            @NotBlank @Size(max = 40) String aisleCode,
            @NotBlank @Size(max = 160) String name,
            @NotNull AisleOrientation orientation,
            @DecimalMin("0") Double offset,
            @DecimalMin("0") Double length
    ) {
        public void applyTo(com.smartcart.layout.Aisle a) {
            a.setAisleCode(aisleCode.trim());
            a.setName(name.trim());
            a.setOrientation(orientation);
            a.setOffset(offset != null ? offset : 0);
            a.setLength(length != null ? length : 0);
        }
    }

    public record ShelfInput(
            @NotBlank @Size(max = 40) String shelfCode,
            @Size(max = 160) String name,
            /** Aisle reference: aisleCode within this document. */
            @NotBlank String aisleCode,
            @DecimalMin("0") Double positionAlong,
            @NotNull ShelfFacing facing,
            /** Optional product UUIDs placed on this shelf (slot order). */
            List<UUID> productIds
    ) {
    }
}
