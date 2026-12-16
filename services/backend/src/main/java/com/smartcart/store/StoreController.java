package com.smartcart.store;

import com.smartcart.common.ApiResponse;
import com.smartcart.inventory.InventoryService;
import com.smartcart.inventory.dto.InventoryResponse;
import com.smartcart.store.dto.StoreRequest;
import com.smartcart.store.dto.StoreRequest.StoreResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class StoreController {

    private final StoreService storeService;
    private final InventoryService inventoryService;

    public StoreController(StoreService storeService, InventoryService inventoryService) {
        this.storeService = storeService;
        this.inventoryService = inventoryService;
    }

    @GetMapping("/stores")
    public ApiResponse<?> list(@PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.page(storeService.list(pageable), "Stores retrieved");
    }

    @GetMapping("/stores/{id}")
    public ApiResponse<StoreResponse> get(@PathVariable UUID id) {
        return ApiResponse.ok(storeService.get(id));
    }

    /** Public stock levels for the customer app (productId → quantities). */
    @GetMapping("/stores/{storeId}/inventory")
    public ApiResponse<List<InventoryResponse>> inventory(@PathVariable UUID storeId) {
        return ApiResponse.ok(inventoryService.listForStore(storeId));
    }

    @PostMapping("/admin/stores")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ResponseEntity<ApiResponse<StoreResponse>> create(@Valid @RequestBody StoreRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Store created", storeService.create(request)));
    }

    @PutMapping("/admin/stores/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<StoreResponse> update(@PathVariable UUID id,
                                             @Valid @RequestBody StoreRequest request) {
        return ApiResponse.ok("Store updated", storeService.update(id, request));
    }
}
