package com.smartcart.category;

import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.category.dto.CategoryRequest;
import com.smartcart.category.dto.CategoryRequest.CategoryResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;

    public CategoryService(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> listActive() {
        return categoryRepository.findByStatusOrderBySortOrderAscNameAsc(Category.Status.ACTIVE)
                .stream().map(CategoryResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public Page<CategoryResponse> listAll(Pageable pageable) {
        return categoryRepository.findAll(pageable).map(CategoryResponse::from);
    }

    @Transactional(readOnly = true)
    public CategoryResponse get(UUID id) {
        return CategoryResponse.from(find(id));
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        Category c = request.toEntity();
        return CategoryResponse.from(categoryRepository.save(c));
    }

    @Transactional
    public CategoryResponse update(UUID id, CategoryRequest request) {
        Category c = find(id);
        request.applyTo(c);
        return CategoryResponse.from(categoryRepository.save(c));
    }

    @Transactional
    public void delete(UUID id) {
        categoryRepository.delete(find(id));
    }

    public Category require(UUID id) {
        return find(id);
    }

    private Category find(UUID id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category", id));
    }
}
