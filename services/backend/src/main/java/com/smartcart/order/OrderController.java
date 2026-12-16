package com.smartcart.order;

import com.smartcart.common.ApiResponse;
import com.smartcart.order.dto.OrderResponse;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping("/orders")
    public ApiResponse<?> list(@PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.page(orderService.listForCurrentUser(pageable), "Orders retrieved");
    }

    @GetMapping("/orders/{id}")
    public ApiResponse<OrderResponse> get(@PathVariable UUID id) {
        return ApiResponse.ok(orderService.get(id));
    }

    @GetMapping("/admin/orders")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<?> listAll(@PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.page(orderService.listAll(pageable), "Orders retrieved");
    }

    /**
     * Creates a PENDING order from the session cart.
     * Payment capture & QR exit pass are implemented in the checkout phase.
     */
    @PostMapping("/sessions/{sessionId}/checkout")
    public ResponseEntity<ApiResponse<OrderResponse>> checkout(@PathVariable UUID sessionId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Order created", orderService.checkout(sessionId)));
    }
}
