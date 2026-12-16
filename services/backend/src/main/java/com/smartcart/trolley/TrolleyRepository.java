package com.smartcart.trolley;

import com.smartcart.store.Store;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TrolleyRepository extends JpaRepository<Trolley, UUID>, JpaSpecificationExecutor<Trolley> {

    List<Trolley> findByStoreId(UUID storeId);

    Optional<Trolley> findByStoreIdAndTrolleyCode(UUID storeId, String trolleyCode);

    @Query("select t from Trolley t join fetch t.store where t.id = :id")
    Optional<Trolley> findWithStore(@Param("id") UUID id);

    boolean existsByStoreIdAndTrolleyCode(UUID storeId, String trolleyCode);
}
