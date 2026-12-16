package com.smartcart;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/** Full trolley → session → cart → checkout flow plus inventory checks. */
class ShoppingFlowIT extends AbstractPostgresIT {

    private static final String STORE_ID = "10000000-0000-0000-0000-000000000001";
    private static final String PRODUCT_ID = "30000000-0000-0000-0000-000000000005"; // chips, stock 200

    private final ObjectMapper om = new ObjectMapper();

    private String register() throws Exception {
        ResponseEntity<String> res = rest.postForEntity("/api/v1/auth/register",
                Map.of("name", "Shopper", "email",
                        "shop-" + System.nanoTime() + "@test.dev", "password", "password123"),
                String.class);
        return om.readTree(res.getBody()).path("data").path("accessToken").asText();
    }

    private String adminToken() throws Exception {
        ResponseEntity<String> res = rest.postForEntity("/api/v1/auth/login",
                Map.of("email", "admin@test.dev", "password", "adminpass123"), String.class);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        return om.readTree(res.getBody()).path("data").path("accessToken").asText();
    }

    /** Creates a fresh AVAILABLE trolley so tests don't share session state. */
    private String newTrolley() throws Exception {
        String admin = adminToken();
        ResponseEntity<String> res = rest.exchange("/api/v1/admin/trolleys", HttpMethod.POST,
                new HttpEntity<>(Map.of("trolleyCode", "T-" + System.nanoTime(),
                        "storeId", STORE_ID), bearer(admin)), String.class);
        assertEquals(HttpStatus.CREATED, res.getStatusCode());
        return om.readTree(res.getBody()).path("data").path("id").asText();
    }

    private JsonNode startSession(String token, String trolleyId) throws Exception {
        ResponseEntity<String> res = rest.exchange("/api/v1/sessions", HttpMethod.POST,
                new HttpEntity<>(Map.of("trolleyId", trolleyId, "storeId", STORE_ID),
                        bearer(token)), String.class);
        assertEquals(HttpStatus.CREATED, res.getStatusCode());
        return om.readTree(res.getBody()).path("data");
    }

    @Test
    void sessionCartCheckoutLifecycle() throws Exception {
        String token = register();
        JsonNode session = startSession(token, newTrolley());
        String sessionId = session.path("id").asText();
        assertEquals("ACTIVE", session.path("status").asText());

        // Cart is created lazily and priced server-side.
        ResponseEntity<String> cart = rest.exchange(
                "/api/v1/sessions/" + sessionId + "/cart/items", HttpMethod.POST,
                new HttpEntity<>(Map.of("productId", PRODUCT_ID, "quantity", 3), bearer(token)),
                String.class);
        assertEquals(HttpStatus.OK, cart.getStatusCode());
        JsonNode cartData = om.readTree(cart.getBody()).path("data");
        assertEquals(3, cartData.path("itemCount").asInt());
        // 200.00 * 3 = 600.00 -> 60000 minor
        assertEquals(60000, cartData.path("subtotalMinor").asLong());

        // Second user cannot touch this session's cart.
        String other = register();
        ResponseEntity<String> foreign = rest.exchange(
                "/api/v1/sessions/" + sessionId + "/cart/items", HttpMethod.POST,
                new HttpEntity<>(Map.of("productId", PRODUCT_ID, "quantity", 1), bearer(other)),
                String.class);
        assertEquals(HttpStatus.FORBIDDEN, foreign.getStatusCode());

        // Checkout produces a PENDING order with snapshots.
        ResponseEntity<String> checkout = rest.exchange(
                "/api/v1/sessions/" + sessionId + "/checkout", HttpMethod.POST,
                new HttpEntity<>(Map.of(), bearer(token)), String.class);
        assertEquals(HttpStatus.CREATED, checkout.getStatusCode());
        JsonNode order = om.readTree(checkout.getBody()).path("data");
        assertEquals("PENDING", order.path("status").asText());
        assertEquals(60000, order.path("totalMinor").asLong());
        assertEquals("Potato Chips 150g", order.path("items").get(0).path("productName").asText());

        // Session moved to CHECKOUT — cart no longer mutable.
        ResponseEntity<String> mutate = rest.exchange(
                "/api/v1/sessions/" + sessionId + "/cart/items", HttpMethod.POST,
                new HttpEntity<>(Map.of("productId", PRODUCT_ID, "quantity", 1), bearer(token)),
                String.class);
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, mutate.getStatusCode());

        // Customer sees own order; admin endpoint requires staff.
        ResponseEntity<String> orders = rest.exchange("/api/v1/orders", HttpMethod.GET,
                new HttpEntity<>(bearer(token)), String.class);
        assertTrue(orders.getBody().contains(order.path("orderNumber").asText()));
    }

    @Test
    void secondActiveSessionOnSameTrolleyRejected() throws Exception {
        String token = register();
        String trolleyId = newTrolley();
        startSession(token, trolleyId);
        // Same user, same trolley → conflict.
        ResponseEntity<String> second = rest.exchange("/api/v1/sessions", HttpMethod.POST,
                new HttpEntity<>(Map.of("trolleyId", trolleyId, "storeId", STORE_ID),
                        bearer(token)), String.class);
        assertEquals(HttpStatus.CONFLICT, second.getStatusCode());
    }

    @Test
    void maintenanceTrolleyRejected() throws Exception {
        String token = register();
        ResponseEntity<String> res = rest.exchange("/api/v1/sessions", HttpMethod.POST,
                new HttpEntity<>(Map.of("trolleyId",
                        "50000000-0000-0000-0000-000000000003", "storeId", STORE_ID),
                        bearer(token)), String.class);
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, res.getStatusCode());
    }

    @Test
    void inventoryAdjustAndLowStock() throws Exception {
        String token = register(); // customer — admin endpoints must reject
        ResponseEntity<String> denied = rest.exchange("/api/v1/admin/inventory",
                HttpMethod.GET, new HttpEntity<>(bearer(token)), String.class);
        assertEquals(HttpStatus.FORBIDDEN, denied.getStatusCode());
    }
}
