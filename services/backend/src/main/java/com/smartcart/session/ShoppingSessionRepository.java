package com.smartcart.session;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ShoppingSessionRepository extends JpaRepository<ShoppingSession, UUID> {

    Optional<ShoppingSession> findByTrolleyIdAndStatus(UUID trolleyId, SessionStatus status);

    List<ShoppingSession> findByCustomerIdOrderByStartedAtDesc(UUID customerId);

    @Query("select s from ShoppingSession s join fetch s.trolley join fetch s.store "
            + "left join fetch s.customer where s.id = :id")
    Optional<ShoppingSession> findWithRelations(@Param("id") UUID id);

    @Query("select count(s) from ShoppingSession s where s.trolley.id = :trolleyId "
            + "and s.status in :statuses")
    long countByTrolleyIdAndStatusIn(@Param("trolleyId") UUID trolleyId,
                                     @Param("statuses") List<SessionStatus> statuses);
}
