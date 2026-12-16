package com.smartcart.layout;

import com.smartcart.common.ApiResponse;
import com.smartcart.layout.dto.AisleRequest;
import com.smartcart.layout.dto.AisleResponse;
import com.smartcart.layout.dto.ShelfRequest;
import com.smartcart.layout.dto.ShelfResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
public class AisleController {

    private final AisleService aisleService;
    private final ShelfService shelfService;

    public AisleController(AisleService aisleService, ShelfService shelfService) {
        this.aisleService = aisleService;
        this.shelfService = shelfService;
    }

    @GetMapping("/api/v1/layouts/{layoutId}/aisles")
    public ApiResponse<List<AisleResponse>> list(@PathVariable UUID layoutId) {
        return ApiResponse.ok(aisleService.listByLayout(layoutId));
    }

    @PostMapping("/api/v1/admin/layouts/{layoutId}/aisles")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ResponseEntity<ApiResponse<AisleResponse>> create(@PathVariable UUID layoutId,
                                                              @Valid @RequestBody AisleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Aisle created", aisleService.create(layoutId, request)));
    }

    @PutMapping("/api/v1/admin/aisles/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<AisleResponse> update(@PathVariable UUID id,
                                             @Valid @RequestBody AisleRequest request) {
        return ApiResponse.ok("Aisle updated", aisleService.update(id, request));
    }

    @DeleteMapping("/api/v1/admin/aisles/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<Void> delete(@PathVariable UUID id) {
        aisleService.delete(id);
        return ApiResponse.ok("Aisle deleted");
    }

    // ------------------------------------------------------------- shelves

    @GetMapping("/api/v1/aisles/{aisleId}/shelves")
    public ApiResponse<List<ShelfResponse>> listShelves(@PathVariable UUID aisleId) {
        return ApiResponse.ok(shelfService.listByAisle(aisleId));
    }

    @PostMapping("/api/v1/admin/aisles/{aisleId}/shelves")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ResponseEntity<ApiResponse<ShelfResponse>> createShelf(@PathVariable UUID aisleId,
                                                                  @Valid @RequestBody ShelfRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Shelf created", shelfService.create(aisleId, request)));
    }

    @PutMapping("/api/v1/admin/shelves/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<ShelfResponse> updateShelf(@PathVariable UUID id,
                                                  @Valid @RequestBody ShelfRequest request) {
        return ApiResponse.ok("Shelf updated", shelfService.update(id, request));
    }

    @DeleteMapping("/api/v1/admin/shelves/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<Void> deleteShelf(@PathVariable UUID id) {
        shelfService.delete(id);
        return ApiResponse.ok("Shelf deleted");
    }
}
