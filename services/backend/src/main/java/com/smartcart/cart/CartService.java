package com.smartcart.cart;

import com.smartcart.cart.dto.AddCartItemRequest;
import com.smartcart.cart.dto.CartItemResponse;
import com.smartcart.cart.dto.CartResponse;
import com.smartcart.cart.dto.UpdateCartItemRequest;
import com.smartcart.exception.BusinessException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.inventory.InventoryService;
import com.smartcart.product.Product;
import com.smartcart.product.ProductService;
import com.smartcart.product.ProductStatus;
import com.smartcart.session.SessionService;
import com.smartcart.session.ShoppingSession;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;

@Service
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final SessionService sessionService;
    private final ProductService productService;
    private final InventoryService inventoryService;

    public CartService(CartRepository cartRepository, CartItemRepository cartItemRepository,
                       SessionService sessionService, ProductService productService,
                       InventoryService inventoryService) {
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.sessionService = sessionService;
        this.productService = productService;
        this.inventoryService = inventoryService;
    }

    @Transactional
    public CartResponse getOrCreateCart(UUID sessionId) {
        ShoppingSession session = sessionService.requireOwnedSession(sessionId);
        ShoppingCart cart = cartRepository.findByShoppingSessionId(sessionId)
                .orElseGet(() -> {
                    ShoppingCart c = new ShoppingCart();
                    c.setShoppingSession(session);
                    c.setStatus(ShoppingCart.Status.ACTIVE);
                    return cartRepository.save(c);
                });
        return toResponse(cart);
    }

    @Transactional
    public CartResponse addItem(UUID sessionId, AddCartItemRequest request) {
        ShoppingSession session = sessionService.requireOpenSession(sessionId);
        Product product = productService.find(request.productId());
        if (product.getStatus() != ProductStatus.ACTIVE) {
            throw new BusinessException("Product is not available");
        }

        ShoppingCart cart = cartRepository.findByShoppingSessionId(sessionId)
                .orElseGet(() -> {
                    ShoppingCart c = new ShoppingCart();
                    c.setShoppingSession(session);
                    return cartRepository.save(c);
                });

        int available = inventoryService.availableFor(session.getStore().getId(), product.getId());
        CartItem existing = cartItemRepository.findByCartIdAndProductId(cart.getId(), product.getId())
                .orElse(null);
        int resultingQty = (existing != null ? existing.getQuantity() : 0) + request.quantity();
        if (available >= 0 && resultingQty > available) {
            throw new BusinessException("Insufficient stock for product: " + product.getProductName());
        }

        if (existing != null) {
            existing.setQuantity(resultingQty);
            cartItemRepository.save(existing);
        } else {
            CartItem item = new CartItem();
            item.setCart(cart);
            item.setProduct(product);
            item.setQuantity(request.quantity());
            cartItemRepository.save(item);
        }
        return toResponse(cartRepository.findById(cart.getId()).orElseThrow());
    }

    @Transactional
    public CartResponse updateItem(UUID itemId, UpdateCartItemRequest request) {
        CartItem item = findItem(itemId);
        ShoppingSession session = sessionService.requireOpenSession(
                item.getCart().getShoppingSession().getId());
        int available = inventoryService.availableFor(
                session.getStore().getId(), item.getProduct().getId());
        if (available >= 0 && request.quantity() > available) {
            throw new BusinessException("Insufficient stock");
        }
        item.setQuantity(request.quantity());
        cartItemRepository.save(item);
        return toResponse(item.getCart());
    }

    @Transactional
    public CartResponse removeItem(UUID itemId) {
        CartItem item = findItem(itemId);
        UUID sessionId = item.getCart().getShoppingSession().getId();
        sessionService.requireOpenSession(sessionId);
        cartItemRepository.delete(item);
        return toResponse(cartRepository.findById(item.getCart().getId()).orElseThrow());
    }

    private CartItem findItem(UUID itemId) {
        return cartItemRepository.findWithProduct(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart item", itemId));
    }

    private CartResponse toResponse(ShoppingCart cart) {
        List<CartItem> items = cartItemRepository.findByCartId(cart.getId());
        List<CartItemResponse> dtos = items.stream().map(CartItemResponse::from).toList();
        int count = dtos.stream().mapToInt(CartItemResponse::quantity).sum();
        BigDecimal subtotal = dtos.stream()
                .map(CartItemResponse::lineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new CartResponse(cart.getId(),
                cart.getShoppingSession().getId(), cart.getStatus().name(),
                dtos, count, subtotal, toMinor(subtotal), "INR", cart.getUpdatedAt());
    }

    private static long toMinor(BigDecimal v) {
        return v.movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValueExact();
    }
}
