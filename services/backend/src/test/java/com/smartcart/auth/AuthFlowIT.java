package com.smartcart.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcart.AbstractPostgresIT;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class AuthFlowIT extends AbstractPostgresIT {

    private final ObjectMapper om = new ObjectMapper();

    private JsonNode registerAndLogin(String email) throws Exception {
        ResponseEntity<String> reg = rest.postForEntity("/api/v1/auth/register",
                Map.of("name", "Test User", "email", email, "password", "password123"), String.class);
        assertEquals(HttpStatus.CREATED, reg.getStatusCode());
        return om.readTree(reg.getBody()).path("data");
    }

    @Test
    void registerLoginRefreshLogoutFlow() throws Exception {
        String email = "flow-" + System.nanoTime() + "@test.dev";
        JsonNode tokens = registerAndLogin(email);
        assertTrue(tokens.path("accessToken").asText().length() > 20);
        assertTrue(tokens.path("refreshToken").asText().length() > 20);
        assertEquals("CUSTOMER", tokens.path("user").path("roles").get(0).asText());

        // Access token works on protected endpoint.
        ResponseEntity<String> me = rest.exchange("/api/v1/users/me", HttpMethod.GET,
                new HttpEntity<>(bearer(tokens.path("accessToken").asText())), String.class);
        assertEquals(HttpStatus.OK, me.getStatusCode());
        assertTrue(me.getBody().contains(email));

        // Refresh rotates tokens.
        ResponseEntity<String> refresh = rest.postForEntity("/api/v1/auth/refresh",
                Map.of("refreshToken", tokens.path("refreshToken").asText()), String.class);
        assertEquals(HttpStatus.OK, refresh.getStatusCode());
        JsonNode rotated = om.readTree(refresh.getBody()).path("data");
        assertNotEquals(tokens.path("refreshToken").asText(),
                rotated.path("refreshToken").asText());

        // Old refresh token is now revoked.
        ResponseEntity<String> reuse = rest.postForEntity("/api/v1/auth/refresh",
                Map.of("refreshToken", tokens.path("refreshToken").asText()), String.class);
        assertEquals(HttpStatus.UNAUTHORIZED, reuse.getStatusCode());

        // Logout revokes the new refresh token.
        rest.postForEntity("/api/v1/auth/logout",
                new HttpEntity<>(Map.of("refreshToken", rotated.path("refreshToken").asText()),
                        bearer(rotated.path("accessToken").asText())), String.class);
        ResponseEntity<String> afterLogout = rest.postForEntity("/api/v1/auth/refresh",
                Map.of("refreshToken", rotated.path("refreshToken").asText()), String.class);
        assertEquals(HttpStatus.UNAUTHORIZED, afterLogout.getStatusCode());
    }

    @Test
    void duplicateEmailRejected() throws Exception {
        String email = "dup-" + System.nanoTime() + "@test.dev";
        registerAndLogin(email);
        ResponseEntity<String> again = rest.postForEntity("/api/v1/auth/register",
                Map.of("name", "Dup", "email", email, "password", "password123"), String.class);
        assertEquals(HttpStatus.CONFLICT, again.getStatusCode());
    }

    @Test
    void badLoginRejected() {
        ResponseEntity<String> res = rest.postForEntity("/api/v1/auth/login",
                Map.of("email", "nobody@test.dev", "password", "wrong"), String.class);
        assertEquals(HttpStatus.UNAUTHORIZED, res.getStatusCode());
    }

    @Test
    void unauthenticatedAccessDenied() {
        ResponseEntity<String> res = rest.getForEntity("/api/v1/admin/users", String.class);
        assertEquals(HttpStatus.UNAUTHORIZED, res.getStatusCode());
    }

    @Test
    void customerCannotAccessAdminEndpoints() throws Exception {
        JsonNode tokens = registerAndLogin("cust-" + System.nanoTime() + "@test.dev");
        ResponseEntity<String> res = rest.exchange("/api/v1/admin/users", HttpMethod.GET,
                new HttpEntity<>(bearer(tokens.path("accessToken").asText())), String.class);
        assertEquals(HttpStatus.FORBIDDEN, res.getStatusCode());
    }

    @Test
    void validationErrorsReturnDetails() {
        ResponseEntity<String> res = rest.postForEntity("/api/v1/auth/register",
                Map.of("name", "", "email", "not-an-email", "password", "x"), String.class);
        assertEquals(HttpStatus.BAD_REQUEST, res.getStatusCode());
        assertTrue(res.getBody().contains("VALIDATION_FAILED"));
    }
}
