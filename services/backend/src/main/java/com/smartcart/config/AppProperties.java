package com.smartcart.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "smartcart")
public record AppProperties(Jwt jwt, Security security, Admin admin) {

    public record Jwt(String secret, long accessTokenExpirationMs, long refreshTokenExpirationMs) {
    }

    public record Security(String corsAllowedOrigins) {
        public String[] origins() {
            if (corsAllowedOrigins == null || corsAllowedOrigins.isBlank()) {
                return new String[0];
            }
            return corsAllowedOrigins.split(",");
        }
    }

    public record Admin(String bootstrapEmail, String bootstrapPassword) {
    }
}
