package com.smartcart.inventory;

import com.smartcart.common.ApiResponse;
import com.smartcart.inventory.dto.InventoryAdjustmentRequest;
import com.smartcart.inventory.dto.InventoryRequest;
import com.smartcart.inventory.dto.InventoryResponse;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/inventory")
@PreAuthorize("hasAnyRole('ADMIN','STAFF')")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @GetMapping
    public ApiResponse<?> list(@RequestParam(required = false) UUID storeId,
                               @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.page(inventoryService.list(storeId, pageable), "Inventory retrieved");
    }

    @GetMapping("/low-stock")
    public ApiResponse<List<InventoryResponse>> lowStock(@RequestParam(required = false) UUID storeId) {
        return ApiResponse.ok(inventoryService.lowStock(storeId));
    }

    @GetMapping("/{id}")
    public ApiResponse<InventoryResponse> get(@PathVariable UUID id) {
        return ApiResponse.ok(inventoryService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<InventoryResponse> upsert(@PathVariable UUID id,
                                                 @Valid @RequestBody InventoryRequest request) {
        return ApiResponse.ok("Inventory updated", inventoryService.update(id, request));
    }

    @PostMapping("/{id}/adjust")
    public ApiResponse<InventoryResponse> adjust(@PathVariable UUID id,
                                                 @Valid @RequestBody InventoryAdjustmentRequest request) {
        return ApiResponse.ok("Inventory adjusted", inventoryService.adjust(id, request));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<InventoryResponse>> create(@Valid @RequestBody InventoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Inventory record created", inventoryService.upsert(request)));
    }
}
