package com.smartcart.layout;

import com.smartcart.store.Store;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StoreLayoutRepository extends JpaRepository<StoreLayout, UUID> {

    List<StoreLayout> findByStoreIdOrderByLayoutNameAsc(UUID storeId);

    Optional<StoreLayout> findByStoreIdAndPublishedTrue(UUID storeId);

    Optional<StoreLayout> findByStoreIdAndLayoutName(UUID storeId, String layoutName);

    @Query("select l from StoreLayout l join fetch l.store where l.id = :id")
    Optional<StoreLayout> findWithStore(@Param("id") UUID id);
}
