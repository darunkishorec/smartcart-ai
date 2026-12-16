package com.smartcart.session;

import com.smartcart.exception.ApiException;
import com.smartcart.exception.BusinessException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.store.Store;
import com.smartcart.store.StoreService;
import com.smartcart.trolley.Trolley;
import com.smartcart.trolley.TrolleyService;
import com.smartcart.trolley.TrolleyStatus;
import com.smartcart.user.User;
import com.smartcart.user.UserRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class SessionService {

    private final ShoppingSessionRepository sessionRepository;
    private final TrolleyService trolleyService;
    private final StoreService storeService;
    private final UserRepository userRepository;

    public SessionService(ShoppingSessionRepository sessionRepository,
                          TrolleyService trolleyService,
                          StoreService storeService,
                          UserRepository userRepository) {
        this.sessionRepository = sessionRepository;
        this.trolleyService = trolleyService;
        this.storeService = storeService;
        this.userRepository = userRepository;
    }

    public record SessionResponse(
            UUID id, UUID trolleyId, String trolleyCode, UUID storeId, String storeName,
            UUID customerId, String status, Instant startedAt, Instant endedAt,
            Instant createdAt, Instant updatedAt) {

        static SessionResponse from(ShoppingSession s) {
            return new SessionResponse(
                    s.getId(),
                    s.getTrolley() != null ? s.getTrolley().getId() : null,
                    s.getTrolley() != null ? s.getTrolley().getTrolleyCode() : null,
                    s.getStore() != null ? s.getStore().getId() : null,
                    s.getStore() != null ? s.getStore().getStoreName() : null,
                    s.getCustomer() != null ? s.getCustomer().getId() : null,
                    s.getStatus().name(), s.getStartedAt(), s.getEndedAt(),
                    s.getCreatedAt(), s.getUpdatedAt());
        }
    }

    public record StartSessionRequest(
            @jakarta.validation.constraints.NotNull UUID trolleyId,
            @jakarta.validation.constraints.NotNull UUID storeId) {
    }

    @Transactional
    public SessionResponse start(StartSessionRequest request) {
        Trolley trolley = trolleyService.find(request.trolleyId());
        Store store = storeService.require(request.storeId());
        if (trolley.getStore() == null || !trolley.getStore().getId().equals(store.getId())) {
            throw new BusinessException("Trolley does not belong to the specified store");
        }
        if (trolley.getStatus() == TrolleyStatus.MAINTENANCE || trolley.getStatus() == TrolleyStatus.OFFLINE) {
            throw new BusinessException("Trolley is not available for sessions");
        }
        long openSessions = sessionRepository.countByTrolleyIdAndStatusIn(
                trolley.getId(), List.of(SessionStatus.ACTIVE, SessionStatus.CHECKOUT));
        if (openSessions > 0) {
            throw ApiException.conflict("Trolley already has an active session");
        }

        ShoppingSession session = new ShoppingSession();
        session.setTrolley(trolley);
        session.setStore(store);
        session.setCustomer(currentUser());
        session.setStatus(SessionStatus.ACTIVE);
        session.setStartedAt(Instant.now());
        sessionRepository.save(session);

        trolley.setStatus(TrolleyStatus.IN_USE);
        trolley.setLastSeenAt(Instant.now());

        return SessionResponse.from(sessionRepository.findWithRelations(session.getId()).orElseThrow());
    }

    @Transactional(readOnly = true)
    public SessionResponse get(UUID id) {
        return SessionResponse.from(requireOwnedSession(id));
    }

    @Transactional(readOnly = true)
    public SessionResponse getActiveForCurrentUser() {
        User user = currentUser();
        return sessionRepository.findByCustomerIdOrderByStartedAtDesc(user.getId()).stream()
                .filter(s -> s.getStatus() == SessionStatus.ACTIVE)
                .findFirst()
                .map(SessionResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("No active shopping session"));
    }

    @Transactional
    public SessionResponse end(UUID id) {
        ShoppingSession session = find(id);
        User user = currentUser();
        if (session.getCustomer() == null || !session.getCustomer().getId().equals(user.getId())) {
            throw ApiException.forbidden("You can only end your own session");
        }
        if (session.getStatus() != SessionStatus.ACTIVE && session.getStatus() != SessionStatus.CHECKOUT) {
            throw new BusinessException("Session is already closed");
        }
        session.setStatus(SessionStatus.COMPLETED);
        session.setEndedAt(Instant.now());
        Trolley trolley = session.getTrolley();
        if (trolley.getStatus() == TrolleyStatus.IN_USE) {
            trolley.setStatus(TrolleyStatus.AVAILABLE);
        }
        trolley.setLastSeenAt(Instant.now());
        return SessionResponse.from(sessionRepository.findWithRelations(id).orElseThrow());
    }

    /** Internal use: load a session and enforce it is open for cart changes. */
    public ShoppingSession requireOpenSession(UUID sessionId) {
        ShoppingSession session = sessionRepository.findWithRelations(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Shopping session", sessionId));
        User user = currentUser();
        if (session.getCustomer() == null || !session.getCustomer().getId().equals(user.getId())) {
            throw ApiException.forbidden("Session does not belong to the current user");
        }
        if (session.getStatus() != SessionStatus.ACTIVE) {
            throw new BusinessException("Session is not open for modifications");
        }
        return session;
    }

    /** Ownership check without the open-status requirement (for reads). */
    public ShoppingSession requireOwnedSession(UUID sessionId) {
        ShoppingSession session = find(sessionId);
        User user = currentUser();
        if (session.getCustomer() == null || !session.getCustomer().getId().equals(user.getId())) {
            throw ApiException.forbidden("Session does not belong to the current user");
        }
        return session;
    }

    public ShoppingSession find(UUID id) {
        return sessionRepository.findWithRelations(id)
                .orElseThrow(() -> new ResourceNotFoundException("Shopping session", id));
    }

    private User currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw ApiException.unauthorized("Authentication required");
        }
        return userRepository.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> ApiException.unauthorized("User not found"));
    }
}
