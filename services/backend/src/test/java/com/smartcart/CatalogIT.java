package com.smartcart;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcart.auth.dto.TokenResponse;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/** Catalog: categories, products, barcode lookup, admin CRUD + RBAC. */
class CatalogIT extends AbstractPostgresIT {

    private final ObjectMapper om = new ObjectMapper();

    private String register(String email) throws Exception {
        ResponseEntity<String> res = rest.postForEntity("/api/v1/auth/register",
                Map.of("name", "Cat Tester", "email", email, "password", "password123"), String.class);
        return om.readTree(res.getBody()).path("data").path("accessToken").asText();
    }

    @Test
    void seededCatalogIsReadable() throws Exception {
        ResponseEntity<String> cats = rest.getForEntity("/api/v1/categories", String.class);
        assertEquals(HttpStatus.OK, cats.getStatusCode());
        JsonNode data = om.readTree(cats.getBody()).path("data");
        assertTrue(data.size() >= 8);

        ResponseEntity<String> products = rest.getForEntity("/api/v1/products?size=50", String.class);
        assertEquals(HttpStatus.OK, products.getStatusCode());
        JsonNode content = om.readTree(products.getBody()).path("data").path("content");
        assertTrue(content.size() >= 8);
        // priceMinor contract: 249.00 -> 24900
        JsonNode first = content.get(0);
        assertTrue(first.path("priceMinor").asLong() > 0);
    }

    @Test
    void barcodeLookup() throws Exception {
        ResponseEntity<String> res = rest.getForEntity(
                "/api/v1/products/barcode/8901000000017", String.class);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertTrue(res.getBody().contains("Fuji Apples"));

        ResponseEntity<String> missing = rest.getForEntity(
                "/api/v1/products/barcode/DOES-NOT-EXIST", String.class);
        assertEquals(HttpStatus.NOT_FOUND, missing.getStatusCode());
    }

    @Test
    void productSearch() throws Exception {
        ResponseEntity<String> res = rest.getForEntity(
                "/api/v1/products/search?q=milk", String.class);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        JsonNode content = om.readTree(res.getBody()).path("data").path("content");
        assertTrue(content.size() >= 1);
    }

    @Test
    void customerCannotCreateProduct() throws Exception {
        String token = register("noprod-" + System.nanoTime() + "@test.dev");
        ResponseEntity<String> res = rest.exchange("/api/v1/admin/products", HttpMethod.POST,
                new HttpEntity<>(Map.of(
                        "productName", "X", "sku", "X-1",
                        "categoryId", "20000000-0000-0000-0000-000000000001",
                        "price", 10), bearer(token)), String.class);
        assertEquals(HttpStatus.FORBIDDEN, res.getStatusCode());
    }
}
