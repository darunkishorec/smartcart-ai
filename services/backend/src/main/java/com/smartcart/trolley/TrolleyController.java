package com.smartcart.trolley;

import com.smartcart.common.ApiResponse;
import com.smartcart.trolley.dto.PositionUpdateRequest;
import com.smartcart.trolley.dto.TrolleyRequest;
import com.smartcart.trolley.dto.TrolleyResponse;
import com.smartcart.trolley.dto.TrolleyUpdateRequest;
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
@RequestMapping("/api/v1")
public class TrolleyController {

    private final TrolleyService trolleyService;

    public TrolleyController(TrolleyService trolleyService) {
        this.trolleyService = trolleyService;
    }

    @GetMapping("/trolleys")
    public ApiResponse<?> list(@RequestParam(required = false) UUID storeId,
                               @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.page(trolleyService.list(storeId, pageable), "Trolleys retrieved");
    }

    @GetMapping("/trolleys/{id}")
    public ApiResponse<TrolleyResponse> get(@PathVariable UUID id) {
        return ApiResponse.ok(trolleyService.get(id));
    }

    @PostMapping("/admin/trolleys")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ResponseEntity<ApiResponse<TrolleyResponse>> create(@Valid @RequestBody TrolleyRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Trolley created", trolleyService.create(request)));
    }

    @PutMapping("/admin/trolleys/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<TrolleyResponse> update(@PathVariable UUID id,
                                               @Valid @RequestBody TrolleyUpdateRequest request) {
        return ApiResponse.ok("Trolley updated", trolleyService.update(id, request));
    }

    /** Live position telemetry contract for future hardware/WS integration. */
    @PutMapping("/admin/trolleys/{id}/position")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<TrolleyResponse> updatePosition(@PathVariable UUID id,
                                                       @Valid @RequestBody PositionUpdateRequest request) {
        return ApiResponse.ok("Position updated", trolleyService.updatePosition(id, request));
    }
}
