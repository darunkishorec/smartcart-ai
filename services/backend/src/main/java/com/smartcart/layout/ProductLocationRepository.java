package com.smartcart.layout;

import com.smartcart.product.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProductLocationRepository extends JpaRepository<ProductLocation, UUID> {

    List<ProductLocation> findByShelfId(UUID shelfId);

    List<ProductLocation> findByShelfIdIn(Collection<UUID> shelfIds);

    List<ProductLocation> findByProductId(UUID productId);

    Optional<ProductLocation> findByShelfIdAndProductIdAndShelfPosition(
            UUID shelfId, UUID productId, int shelfPosition);

    @Query("select pl from ProductLocation pl join fetch pl.product where pl.shelf.id in :shelfIds")
    List<ProductLocation> findByShelfIdsWithProduct(@Param("shelfIds") Collection<UUID> shelfIds);

    void deleteByShelfId(UUID shelfId);

    void deleteByProductId(UUID productId);
}
