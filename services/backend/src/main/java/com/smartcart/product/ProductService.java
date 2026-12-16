package com.smartcart.product;

import com.smartcart.category.Category;
import com.smartcart.category.CategoryService;
import com.smartcart.exception.ApiException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.product.dto.ProductRequest;
import com.smartcart.product.dto.ProductRequest.ProductResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryService categoryService;

    public ProductService(ProductRepository productRepository, CategoryService categoryService) {
        this.productRepository = productRepository;
        this.categoryService = categoryService;
    }

    @Transactional(readOnly = true)
    public Page<ProductResponse> search(String q, UUID categoryId, ProductStatus status, Pageable pageable) {
        return productRepository.search(
                        blankToNull(q), categoryId, status != null ? status : ProductStatus.ACTIVE, pageable)
                .map(ProductResponse::from);
    }

    @Transactional(readOnly = true)
    public Page<ProductResponse> searchAll(String q, UUID categoryId, Pageable pageable) {
        return productRepository.search(blankToNull(q), categoryId, null, pageable)
                .map(ProductResponse::from);
    }

    @Transactional(readOnly = true)
    public ProductResponse get(UUID id) {
        return ProductResponse.from(find(id));
    }

    @Transactional(readOnly = true)
    public ProductResponse getByBarcode(String barcode) {
        return productRepository.findByBarcode(barcode.trim())
                .map(ProductResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Product with barcode " + barcode));
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        if (productRepository.existsBySkuIgnoreCase(request.sku().trim())) {
            throw ApiException.conflict("SKU already exists: " + request.sku());
        }
        Category category = categoryService.require(request.categoryId());
        Product saved = productRepository.save(request.toEntity(category));
        return ProductResponse.from(productRepository.findById(saved.getId()).orElseThrow());
    }

    @Transactional
    public ProductResponse update(UUID id, ProductRequest request) {
        Product product = find(id);
        Category category = categoryService.require(request.categoryId());
        request.applyTo(product, category);
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    public void delete(UUID id) {
        Product product = find(id);
        product.setStatus(ProductStatus.DISCONTINUED);
        productRepository.save(product);
    }

    public Product find(UUID id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product", id));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
