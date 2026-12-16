package com.smartcart.layout;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ShelfRepository extends JpaRepository<Shelf, UUID> {

    List<Shelf> findByAisleIdOrderByPositionAlongAsc(UUID aisleId);

    List<Shelf> findByAisleLayoutId(UUID layoutId);

    List<Shelf> findByAisleLayoutIdIn(Collection<UUID> layoutIds);

    Optional<Shelf> findByAisleIdAndShelfCode(UUID aisleId, String shelfCode);

    boolean existsByAisleIdAndShelfCode(UUID aisleId, String shelfCode);
}
