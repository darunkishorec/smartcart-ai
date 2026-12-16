package com.smartcart.config;

import com.smartcart.user.AccountStatus;
import com.smartcart.user.Role;
import com.smartcart.user.RoleRepository;
import com.smartcart.user.User;
import com.smartcart.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Bootstraps the ADMIN role user from SMARTCART_ADMIN_EMAIL /
 * SMARTCART_ADMIN_PASSWORD env vars when configured. No-op otherwise.
 */
@Component
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties properties;

    public AdminBootstrapRunner(UserRepository userRepository, RoleRepository roleRepository,
                                PasswordEncoder passwordEncoder, AppProperties properties) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.properties = properties;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        AppProperties.Admin admin = properties.admin();
        if (admin == null || admin.bootstrapEmail() == null || admin.bootstrapEmail().isBlank()
                || admin.bootstrapPassword() == null || admin.bootstrapPassword().isBlank()) {
            return;
        }
        String email = admin.bootstrapEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return;
        }
        Role adminRole = roleRepository.findByName("ADMIN")
                .orElseGet(() -> roleRepository.save(new Role(UUID.randomUUID(), "ADMIN")));
        Role staffRole = roleRepository.findByName("STAFF").orElse(null);

        User user = new User();
        user.setName("Store Administrator");
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(admin.bootstrapPassword()));
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.getRoles().add(adminRole);
        if (staffRole != null) {
            user.getRoles().add(staffRole);
        }
        userRepository.save(user);
        log.info("Bootstrapped admin user {}", email);
    }
}
