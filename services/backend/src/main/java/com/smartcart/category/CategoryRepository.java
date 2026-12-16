package com.smartcart.category;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CategoryRepository extends JpaRepository<Category, UUID> {

    Page<Category> findByStatus(Category.Status status, Pageable pageable);

    List<Category> findByStatusOrderBySortOrderAscNameAsc(Category.Status status);
}
