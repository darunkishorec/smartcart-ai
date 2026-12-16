package com.smartcart.user;

import com.smartcart.common.ApiResponse;
import com.smartcart.user.dto.AdminUserUpdateRequest;
import com.smartcart.user.dto.UserResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/users/me")
    public ApiResponse<UserResponse> me() {
        return ApiResponse.ok(userService.me());
    }

    @GetMapping("/admin/users")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<?> list(@PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.page(userService.list(pageable), "Users retrieved");
    }

    @GetMapping("/admin/users/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<UserResponse> get(@PathVariable UUID id) {
        return ApiResponse.ok(userService.get(id));
    }

    @PutMapping("/admin/users/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<UserResponse> updateStatus(@PathVariable UUID id,
                                                  @Valid @RequestBody AdminUserUpdateRequest request) {
        return ApiResponse.ok("User status updated", userService.updateStatus(id, request.accountStatus()));
    }
}
