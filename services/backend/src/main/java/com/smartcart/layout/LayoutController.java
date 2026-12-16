package com.smartcart.layout;

import com.smartcart.common.ApiResponse;
import com.smartcart.layout.dto.LayoutDocumentRequest;
import com.smartcart.layout.dto.LayoutViewResponse;
import jakarta.validation.Valid;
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
public class LayoutController {

    private final LayoutService layoutService;

    public LayoutController(LayoutService layoutService) {
        this.layoutService = layoutService;
    }

    /** Published layout for customer map rendering. */
    @GetMapping("/stores/{storeId}/layout")
    public ApiResponse<LayoutViewResponse> publishedForStore(@PathVariable UUID storeId) {
        return ApiResponse.ok(layoutService.getPublishedForStore(storeId));
    }

    @GetMapping("/layouts/{layoutId}")
    public ApiResponse<LayoutViewResponse> get(@PathVariable UUID layoutId) {
        return ApiResponse.ok(layoutService.get(layoutId));
    }

    @GetMapping("/stores/{storeId}/layouts")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<List<LayoutViewResponse>> listForStore(@PathVariable UUID storeId) {
        return ApiResponse.ok(layoutService.listByStore(storeId).stream()
                .map(l -> layoutService.get(l.getId())).toList());
    }

    @PostMapping("/admin/layouts")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ResponseEntity<ApiResponse<LayoutViewResponse>> create(
            @org.springframework.web.bind.annotation.RequestParam UUID storeId,
            @Valid @RequestBody LayoutDocumentRequest doc) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Layout created", layoutService.create(storeId, doc)));
    }

    @PutMapping("/admin/layouts/{layoutId}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<LayoutViewResponse> update(@PathVariable UUID layoutId,
                                                  @Valid @RequestBody LayoutDocumentRequest doc) {
        return ApiResponse.ok("Layout updated", layoutService.update(layoutId, doc));
    }

    @PostMapping("/admin/layouts/{layoutId}/publish")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<LayoutViewResponse> publish(@PathVariable UUID layoutId) {
        return ApiResponse.ok("Layout published", layoutService.publish(layoutId));
    }

    @PostMapping("/admin/layouts/{layoutId}/unpublish")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<LayoutViewResponse> unpublish(@PathVariable UUID layoutId) {
        return ApiResponse.ok("Layout unpublished", layoutService.unpublish(layoutId));
    }
}
