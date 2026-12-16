package com.smartcart.layout;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AisleRepository extends JpaRepository<Aisle, UUID> {

    List<Aisle> findByLayoutIdOrderByNameAsc(UUID layoutId);

    Optional<Aisle> findByLayoutIdAndAisleCode(UUID layoutId, String aisleCode);

    boolean existsByLayoutIdAndAisleCode(UUID layoutId, String aisleCode);
}
