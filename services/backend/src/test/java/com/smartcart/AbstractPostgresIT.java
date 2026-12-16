package com.smartcart;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
public abstract class AbstractPostgresIT {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("smartcart_test")
            .withUsername("smartcart")
            .withPassword("smartcart");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("smartcart.jwt.secret",
                () -> "test-secret-key-that-is-at-least-32-bytes-long!!");
        registry.add("smartcart.admin.bootstrap-email", () -> "admin@test.dev");
        registry.add("smartcart.admin.bootstrap-password", () -> "adminpass123");
    }

    @Autowired
    protected TestRestTemplate rest;

    protected org.springframework.http.HttpHeaders bearer(String token) {
        org.springframework.http.HttpHeaders h = new org.springframework.http.HttpHeaders();
        h.setBearerAuth(token);
        h.setContentType(org.springframework.http.MediaType.APPLICATION_JSON);
        return h;
    }

    @Test
    void contextLoads() {
        ResponseEntity<String> res = rest.getForEntity("/actuator/health", String.class);
        org.junit.jupiter.api.Assertions.assertEquals(HttpStatus.OK, res.getStatusCode());
    }
}
