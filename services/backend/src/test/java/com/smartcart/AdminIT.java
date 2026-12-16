package com.smartcart;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/** Admin-side: inventory adjustments, trolleys, store layouts, aisles,
 *  shelves and product locations. */
class AdminIT extends AbstractPostgresIT {

    private static final String STORE_ID = "10000000-0000-0000-0000-000000000001";
    private static final String PRODUCT_ID = "30000000-0000-0000-0000-000000000001";
    private static final String INV_ID = "40000000-0000-0000-0000-000000000001"; // apples, 120

    private final ObjectMapper om = new ObjectMapper();

    private String adminToken() throws Exception {
        ResponseEntity<String> res = rest.postForEntity("/api/v1/auth/login",
                Map.of("email", "admin@test.dev", "password", "adminpass123"), String.class);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        return om.readTree(res.getBody()).path("data").path("accessToken").asText();
    }

    @Test
    void inventoryAdjustAndLowStock() throws Exception {
        String admin = adminToken();

        // +10 stock
        ResponseEntity<String> adj = rest.exchange(
                "/api/v1/admin/inventory/" + INV_ID + "/adjust", HttpMethod.POST,
                new HttpEntity<>(Map.of("delta", 10, "reason", "restock"), bearer(admin)),
                String.class);
        assertEquals(HttpStatus.OK, adj.getStatusCode());
        assertEquals(130, om.readTree(adj.getBody()).path("data").path("availableQuantity").asInt());

        // Negative result rejected.
        ResponseEntity<String> neg = rest.exchange(
                "/api/v1/admin/inventory/" + INV_ID + "/adjust", HttpMethod.POST,
                new HttpEntity<>(Map.of("delta", -9999, "reason", "shrink"), bearer(admin)),
                String.class);
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, neg.getStatusCode());

        // Low-stock list works.
        ResponseEntity<String> low = rest.exchange("/api/v1/admin/inventory/low-stock",
                HttpMethod.GET, new HttpEntity<>(bearer(admin)), String.class);
        assertEquals(HttpStatus.OK, low.getStatusCode());
    }

    @Test
    void trolleyCrudAndPosition() throws Exception {
        String admin = adminToken();

        ResponseEntity<String> create = rest.exchange("/api/v1/admin/trolleys", HttpMethod.POST,
                new HttpEntity<>(Map.of("trolleyCode", "Z-999", "storeId", STORE_ID),
                        bearer(admin)), String.class);
        assertEquals(HttpStatus.CREATED, create.getStatusCode());
        String trolleyId = om.readTree(create.getBody()).path("data").path("id").asText();

        // Duplicate code in same store → conflict.
        ResponseEntity<String> dup = rest.exchange("/api/v1/admin/trolleys", HttpMethod.POST,
                new HttpEntity<>(Map.of("trolleyCode", "Z-999", "storeId", STORE_ID),
                        bearer(admin)), String.class);
        assertEquals(HttpStatus.CONFLICT, dup.getStatusCode());

        // Position telemetry contract.
        ResponseEntity<String> pos = rest.exchange(
                "/api/v1/admin/trolleys/" + trolleyId + "/position", HttpMethod.PUT,
                new HttpEntity<>(Map.of("x", 12.5, "y", 8.0, "z", 0.0,
                        "heading", 1.57, "movementStatus", "moving"), bearer(admin)),
                String.class);
        assertEquals(HttpStatus.OK, pos.getStatusCode());
        JsonNode d = om.readTree(pos.getBody()).path("data");
        assertEquals(12.5, d.path("positionX").asDouble());
        assertEquals("moving", d.path("movementStatus").asText());
    }

    @Test
    void layoutDocumentPublishAndMapRead() throws Exception {
        String admin = adminToken();

        Map<String, Object> doc = Map.of(
                "layoutName", "Floor Plan A",
                "width", 64.0, "length", 44.0,
                "pointsOfInterest", List.of(Map.of(
                        "id", "poi-entrance", "name", "Main Entrance",
                        "position", Map.of("x", 32.0, "y", 42.0), "kind", "entrance")),
                "aisles", List.of(
                        Map.of("aisleCode", "A1", "name", "Produce Aisle",
                                "orientation", "HORIZONTAL", "offset", 10.0, "length", 56.0),
                        Map.of("aisleCode", "A2", "name", "Dairy Aisle",
                                "orientation", "HORIZONTAL", "offset", 16.0, "length", 56.0)),
                "shelves", List.of(
                        Map.of("shelfCode", "S1", "name", "P1", "aisleCode", "A1",
                                "positionAlong", 14.0, "facing", "SOUTH",
                                "productIds", List.of(PRODUCT_ID))));

        ResponseEntity<String> create = rest.exchange(
                "/api/v1/admin/layouts?storeId=" + STORE_ID, HttpMethod.POST,
                new HttpEntity<>(doc, bearer(admin)), String.class);
        assertEquals(HttpStatus.CREATED, create.getStatusCode());
        JsonNode layout = om.readTree(create.getBody()).path("data");
        String layoutId = layout.path("id").asText();
        assertEquals(2, layout.path("aisles").size());
        assertEquals(1, layout.path("shelves").size());
        assertEquals(PRODUCT_ID, layout.path("shelves").get(0).path("productIds").get(0).asText());
        assertEquals("entrance", layout.path("pointsOfInterest").get(0).path("kind").asText());

        // Draft not visible to the public map endpoint.
        ResponseEntity<String> pubBefore = rest.getForEntity(
                "/api/v1/stores/" + STORE_ID + "/layout", String.class);
        assertEquals(HttpStatus.NOT_FOUND, pubBefore.getStatusCode());

        // Publish → map endpoint returns StoreLayout-shaped payload.
        ResponseEntity<String> publish = rest.exchange(
                "/api/v1/admin/layouts/" + layoutId + "/publish", HttpMethod.POST,
                new HttpEntity<>(Map.of(), bearer(admin)), String.class);
        assertEquals(HttpStatus.OK, publish.getStatusCode());
        assertTrue(publish.getBody().contains("\"published\":true"));

        ResponseEntity<String> pubAfter = rest.getForEntity(
                "/api/v1/stores/" + STORE_ID + "/layout", String.class);
        assertEquals(HttpStatus.OK, pubAfter.getStatusCode());
        JsonNode view = om.readTree(pubAfter.getBody()).path("data");
        assertEquals("horizontal", view.path("aisles").get(0).path("orientation").asText());
        assertEquals("south", view.path("shelves").get(0).path("facing").asText());
        assertEquals(64.0, view.path("dimensions").path("width").asDouble());

        // Granular aisle/shelf endpoints.
        String aisleId = view.path("aisles").get(0).path("id").asText();
        ResponseEntity<String> shelves = rest.exchange(
                "/api/v1/aisles/" + aisleId + "/shelves", HttpMethod.GET,
                new HttpEntity<>(bearer(admin)), String.class);
        assertEquals(HttpStatus.OK, shelves.getStatusCode());
        assertTrue(shelves.getBody().contains("S1"));

        // Product location lookup.
        ResponseEntity<String> loc = rest.getForEntity(
                "/api/v1/products/" + PRODUCT_ID + "/location", String.class);
        assertEquals(HttpStatus.OK, loc.getStatusCode());
        assertTrue(loc.getBody().contains(layoutId));
    }
}
