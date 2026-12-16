package com.smartcart.layout;

import com.smartcart.common.ApiResponse;
import com.smartcart.layout.dto.ProductLocationRequest;
import com.smartcart.layout.dto.ProductLocationResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
public class ProductLocationController {

    private final ShelfService shelfService;

    public ProductLocationController(ShelfService shelfService) {
        this.shelfService = shelfService;
    }

    @GetMapping("/api/v1/products/{productId}/location")
    public ApiResponse<List<ProductLocationResponse>> locations(@PathVariable UUID productId) {
        return ApiResponse.ok(shelfService.locationsForProduct(productId));
    }

    @PutMapping("/api/v1/admin/products/{productId}/location")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ResponseEntity<ApiResponse<ProductLocationResponse>> assign(
            @PathVariable UUID productId,
            @Valid @RequestBody ProductLocationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Product location saved", shelfService.assign(productId, request)));
    }

    @DeleteMapping("/api/v1/admin/product-locations/{locationId}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<Void> remove(@PathVariable UUID locationId) {
        shelfService.removeLocation(locationId);
        return ApiResponse.ok("Product location removed");
    }
}
