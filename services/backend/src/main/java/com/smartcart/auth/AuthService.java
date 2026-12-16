package com.smartcart.auth;

import com.smartcart.auth.dto.LoginRequest;
import com.smartcart.auth.dto.RefreshRequest;
import com.smartcart.auth.dto.RegisterRequest;
import com.smartcart.auth.dto.TokenResponse;
import com.smartcart.exception.ApiException;
import com.smartcart.security.JwtService;
import com.smartcart.user.AccountStatus;
import com.smartcart.user.Role;
import com.smartcart.user.RoleRepository;
import com.smartcart.user.User;
import com.smartcart.user.UserRepository;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    private static final String CUSTOMER_ROLE = "CUSTOMER";

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthService(UserRepository userRepository, RoleRepository roleRepository,
                       PasswordEncoder passwordEncoder, AuthenticationManager authenticationManager,
                       JwtService jwtService, RefreshTokenRepository refreshTokenRepository) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.refreshTokenRepository = refreshTokenRepository;
    }

    @Transactional
    public TokenResponse register(RegisterRequest request) {
        if (userRepository.existsByEmailIgnoreCase(request.email())) {
            throw ApiException.conflict("Email already registered");
        }
        Role customerRole = roleRepository.findByName(CUSTOMER_ROLE)
                .orElseThrow(() -> new IllegalStateException("CUSTOMER role missing — run migrations"));

        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(request.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setPhone(request.phone());
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.getRoles().add(customerRole);
        userRepository.save(user);

        return issueTokens(user);
    }

    @Transactional
    public TokenResponse login(LoginRequest request) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.email().trim().toLowerCase(), request.password()));
        User user = userRepository.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> ApiException.unauthorized("Invalid credentials"));
        if (user.getAccountStatus() != AccountStatus.ACTIVE) {
            throw ApiException.unauthorized("Account is not active");
        }
        return issueTokens(user);
    }

    @Transactional
    public TokenResponse refresh(RefreshRequest request) {
        String hash = sha256Hex(request.refreshToken());
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.unauthorized("Refresh token expired or revoked");
        }
        User user = stored.getUser();
        if (user.getAccountStatus() != AccountStatus.ACTIVE) {
            throw ApiException.unauthorized("Account is not active");
        }
        // Rotate: revoke old token, issue a fresh pair.
        stored.setRevoked(true);
        stored.setRevokedAt(Instant.now());
        return issueTokens(user);
    }

    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return;
        }
        refreshTokenRepository.findByTokenHash(sha256Hex(refreshToken)).ifPresent(t -> {
            t.setRevoked(true);
            t.setRevokedAt(Instant.now());
        });
    }

    private TokenResponse issueTokens(User user) {
        List<String> roles = user.getRoles().stream().map(Role::getName).sorted().toList();
        String access = jwtService.issueAccessToken(user.getId(), user.getEmail(), roles);

        byte[] raw = new byte[48];
        secureRandom.nextBytes(raw);
        String refresh = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);

        RefreshToken entity = new RefreshToken();
        entity.setUser(user);
        entity.setTokenHash(sha256Hex(refresh));
        entity.setExpiresAt(Instant.now().plusMillis(jwtService.getRefreshTtlMs()));
        refreshTokenRepository.save(entity);

        return new TokenResponse(access, refresh, "Bearer",
                jwtService.getAccessTtlMs() / 1000,
                new TokenResponse.UserInfo(user.getId(), user.getName(), user.getEmail(), roles));
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(
                    digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
