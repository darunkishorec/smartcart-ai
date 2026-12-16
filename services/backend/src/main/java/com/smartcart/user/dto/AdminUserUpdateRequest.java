package com.smartcart.user.dto;

import com.smartcart.user.AccountStatus;
import jakarta.validation.constraints.NotNull;

public record AdminUserUpdateRequest(@NotNull AccountStatus accountStatus) {
}
