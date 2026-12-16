package com.smartcart.user.dto;

import com.smartcart.user.User;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record UserResponse(UUID id, String name, String email, String phone,
                           String accountStatus, List<String> roles,
                           Instant createdAt) {
    public static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getName(), u.getEmail(), u.getPhone(),
                u.getAccountStatus().name(),
                u.getRoles().stream().map(r -> r.getName()).sorted().toList(),
                u.getCreatedAt());
    }
}
