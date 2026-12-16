package com.smartcart.product;

import com.smartcart.category.Category;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ProductRepository extends JpaRepository<Product, UUID> {

    Optional<Product> findBySkuIgnoreCase(String sku);

    Optional<Product> findByBarcode(String barcode);

    boolean existsBySkuIgnoreCase(String sku);

    @EntityGraph(attributePaths = "category")
    @Query("select p from Product p where (:status is null or p.status = :status) "
            + "and (:categoryId is null or p.category.id = :categoryId) "
            + "and (:q is null or lower(p.productName) like lower(concat('%', :q, '%')) "
            + "     or lower(p.brand) like lower(concat('%', :q, '%')) "
            + "     or lower(p.sku) like lower(concat('%', :q, '%')))")
    Page<Product> search(@Param("q") String q,
                         @Param("categoryId") UUID categoryId,
                         @Param("status") ProductStatus status,
                         Pageable pageable);
}
