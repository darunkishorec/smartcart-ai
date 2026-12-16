package com.smartcart.layout.dto;

import com.smartcart.layout.Aisle;

import java.util.UUID;

public record AisleResponse(UUID id, UUID layoutId, String aisleCode, String name,
                            String orientation, double offset, double length) {
    public static AisleResponse from(Aisle a) {
        return new AisleResponse(a.getId(), a.getLayout().getId(), a.getAisleCode(), a.getName(),
                a.getOrientation().name(), a.getOffset(), a.getLength());
    }
}
