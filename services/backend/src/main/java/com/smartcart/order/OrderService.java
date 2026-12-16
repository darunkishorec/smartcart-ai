package com.smartcart.order;

import com.smartcart.cart.CartItem;
import com.smartcart.cart.CartItemRepository;
import com.smartcart.cart.CartRepository;
import com.smartcart.cart.ShoppingCart;
import com.smartcart.exception.ApiException;
import com.smartcart.exception.BusinessException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.order.dto.OrderResponse;
import com.smartcart.session.SessionStatus;
import com.smartcart.session.ShoppingSession;
import com.smartcart.session.ShoppingSessionRepository;
import com.smartcart.user.User;
import com.smartcart.user.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ShoppingSessionRepository sessionRepository;
    private final UserRepository userRepository;

    public OrderService(OrderRepository orderRepository, OrderItemRepository orderItemRepository,
                        CartRepository cartRepository, CartItemRepository cartItemRepository,
                        ShoppingSessionRepository sessionRepository,
                        UserRepository userRepository) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public Page<OrderResponse> listForCurrentUser(Pageable pageable) {
        User user = currentUser();
        return orderRepository.findByCustomerIdOrderByCreatedAtDesc(user.getId(), pageable)
                .map(this::withItems);
    }

    @Transactional(readOnly = true)
    public Page<OrderResponse> listAll(Pageable pageable) {
        return orderRepository.findAllByOrderByCreatedAtDesc(pageable)
                .map(this::withItems);
    }

    @Transactional(readOnly = true)
    public OrderResponse get(UUID id) {
        Order order = orderRepository.findWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order", id));
        User user = currentUser();
        boolean privileged = user.getRoles().stream()
                .anyMatch(r -> r.getName().equals("ADMIN") || r.getName().equals("STAFF"));
        if (!privileged && (order.getCustomer() == null
                || !order.getCustomer().getId().equals(user.getId()))) {
            throw ApiException.forbidden("Order does not belong to you");
        }
        return OrderResponse.from(order);
    }

    /**
     * Minimal checkout: snapshot the open session's cart into a PENDING order.
     * Payment/QR verification arrive in a later phase; totals are computed
     * server-side from current product prices — client totals are never trusted.
     */
    @Transactional
    public OrderResponse checkout(UUID sessionId) {
        ShoppingSession s = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Shopping session", sessionId));
        User user = currentUser();
        if (s.getCustomer() == null || !s.getCustomer().getId().equals(user.getId())) {
            throw ApiException.forbidden("Session does not belong to you");
        }
        if (s.getStatus() != SessionStatus.ACTIVE) {
            throw new BusinessException("Session is not open for checkout");
        }
        ShoppingCart cart = cartRepository.findByShoppingSessionId(sessionId)
                .orElseThrow(() -> new BusinessException("Cart is empty"));
        List<CartItem> cartItems = cartItemRepository.findByCartId(cart.getId());
        if (cartItems.isEmpty()) {
            throw new BusinessException("Cart is empty");
        }

        Order order = new Order();
        order.setOrderNumber(generateOrderNumber());
        order.setShoppingSession(s);
        order.setCustomer(user);
        order.setStore(s.getStore());
        order.setStatus(Order.Status.PENDING);

        BigDecimal subtotal = BigDecimal.ZERO;
        for (CartItem ci : cartItems) {
            var product = ci.getProduct();
            BigDecimal unit = product.getDiscountPrice() != null
                    ? product.getDiscountPrice() : product.getPrice();
            BigDecimal line = unit.multiply(BigDecimal.valueOf(ci.getQuantity()));
            subtotal = subtotal.add(line);

            OrderItem oi = new OrderItem();
            oi.setOrder(order);
            oi.setProduct(product);
            oi.setProductNameSnapshot(product.getProductName());
            oi.setUnitPriceSnapshot(unit);
            oi.setQuantity(ci.getQuantity());
            oi.setLineTotal(line);
            orderItemRepository.save(oi);
        }
        // Tax/discount policy is finalized in the payments phase; default 0.
        order.setSubtotal(subtotal);
        order.setDiscount(BigDecimal.ZERO);
        order.setTax(BigDecimal.ZERO);
        order.setTotal(subtotal);

        Order saved = orderRepository.save(order);
        cart.setStatus(ShoppingCart.Status.CHECKOUT);
        s.setStatus(SessionStatus.CHECKOUT);
        return OrderResponse.from(orderRepository.findWithDetails(saved.getId()).orElseThrow());
    }

    private OrderResponse withItems(Order o) {
        // Force item initialization inside the transaction.
        if (o.getItems() != null) {
            o.getItems().size();
        }
        return OrderResponse.from(o);
    }

    private User currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw ApiException.unauthorized("Authentication required");
        }
        return userRepository.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> ApiException.unauthorized("User not found"));
    }

    private String generateOrderNumber() {
        return "ORD-" + Instant.now().toEpochMilli() + "-"
                + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
    }
}
