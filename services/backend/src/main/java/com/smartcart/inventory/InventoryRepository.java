package com.smartcart.inventory;

import com.smartcart.product.Product;
import com.smartcart.store.Store;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InventoryRepository extends JpaRepository<Inventory, UUID> {

    Optional<Inventory> findByStoreIdAndProductId(UUID storeId, UUID productId);

    @EntityGraph(attributePaths = {"store", "product"})
    Page<Inventory> findAll(Pageable pageable);

    @EntityGraph(attributePaths = {"store", "product"})
    @Query("select i from Inventory i where i.availableQuantity <= i.reorderLevel")
    List<Inventory> findLowStock();

    @EntityGraph(attributePaths = {"store", "product"})
    Page<Inventory> findByStoreId(UUID storeId, Pageable pageable);

    @EntityGraph(attributePaths = {"store", "product"})
    List<Inventory> findByStoreId(UUID storeId);

    @EntityGraph(attributePaths = {"store", "product"})
    @Query("select i from Inventory i where i.store.id = :storeId and i.availableQuantity <= i.reorderLevel")
    List<Inventory> findLowStockByStore(@Param("storeId") UUID storeId);
}
