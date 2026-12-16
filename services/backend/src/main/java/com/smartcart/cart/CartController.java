package com.smartcart.cart;

import com.smartcart.cart.dto.AddCartItemRequest;
import com.smartcart.cart.dto.CartResponse;
import com.smartcart.cart.dto.UpdateCartItemRequest;
import com.smartcart.common.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping("/sessions/{sessionId}/cart")
    public ApiResponse<CartResponse> getCart(@PathVariable UUID sessionId) {
        return ApiResponse.ok(cartService.getOrCreateCart(sessionId));
    }

    @PostMapping("/sessions/{sessionId}/cart/items")
    public ApiResponse<CartResponse> addItem(@PathVariable UUID sessionId,
                                             @Valid @RequestBody AddCartItemRequest request) {
        return ApiResponse.ok("Item added", cartService.addItem(sessionId, request));
    }

    @PutMapping("/cart/items/{itemId}")
    public ApiResponse<CartResponse> updateItem(@PathVariable UUID itemId,
                                                @Valid @RequestBody UpdateCartItemRequest request) {
        return ApiResponse.ok("Item updated", cartService.updateItem(itemId, request));
    }

    @DeleteMapping("/cart/items/{itemId}")
    public ApiResponse<CartResponse> removeItem(@PathVariable UUID itemId) {
        return ApiResponse.ok("Item removed", cartService.removeItem(itemId));
    }
}
