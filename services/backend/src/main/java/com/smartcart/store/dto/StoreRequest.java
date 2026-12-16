package com.smartcart.store.dto;

import com.smartcart.store.Store;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record StoreRequest(
        @NotBlank @Size(max = 40) String storeCode,
        @NotBlank @Size(max = 160) String storeName,
        String address,
        Store.Status status
) {
    public Store toEntity() {
        Store s = new Store();
        s.setStoreCode(storeCode.trim());
        s.setStoreName(storeName.trim());
        s.setAddress(address);
        s.setStatus(status != null ? status : Store.Status.ACTIVE);
        return s;
    }

    public void applyTo(Store s) {
        s.setStoreName(storeName.trim());
        s.setAddress(address);
        if (status != null) {
            s.setStatus(status);
        }
    }

    public record StoreResponse(UUID id, String storeCode, String storeName,
                                String address, String status,
                                Instant createdAt, Instant updatedAt) {
        public static StoreResponse from(Store s) {
            return new StoreResponse(s.getId(), s.getStoreCode(), s.getStoreName(),
                    s.getAddress(), s.getStatus().name(), s.getCreatedAt(), s.getUpdatedAt());
        }
    }
}
