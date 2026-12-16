package com.smartcart.category.dto;

import com.smartcart.category.Category;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record CategoryRequest(
        @NotBlank @Size(max = 120) String name,
        String description,
        @Size(max = 500) String imageUrl,
        @Size(max = 60) String icon,
        Integer sortOrder,
        Category.Status status
) {
    public Category toEntity() {
        Category c = new Category();
        applyTo(c);
        return c;
    }

    public void applyTo(Category c) {
        c.setName(name.trim());
        c.setDescription(description);
        c.setImageUrl(imageUrl);
        c.setIcon(icon);
        if (sortOrder != null) {
            c.setSortOrder(sortOrder);
        }
        c.setStatus(status != null ? status : Category.Status.ACTIVE);
    }

    public record CategoryResponse(UUID id, String name, String description, String imageUrl,
                                   String icon, int sortOrder, String status,
                                   Instant createdAt, Instant updatedAt) {
        public static CategoryResponse from(Category c) {
            return new CategoryResponse(c.getId(), c.getName(), c.getDescription(), c.getImageUrl(),
                    c.getIcon(), c.getSortOrder(), c.getStatus().name(),
                    c.getCreatedAt(), c.getUpdatedAt());
        }
    }
}
