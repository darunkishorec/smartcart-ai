package com.smartcart.product;

import com.smartcart.common.ApiResponse;
import com.smartcart.product.ProductStatus;
import com.smartcart.product.dto.ProductRequest;
import com.smartcart.product.dto.ProductRequest.ProductResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping("/products")
    public ApiResponse<?> list(@RequestParam(required = false) String q,
                               @RequestParam(required = false) UUID categoryId,
                               @RequestParam(required = false) ProductStatus status,
                               @PageableDefault(size = 20, sort = "productName") Pageable pageable) {
        return ApiResponse.page(productService.search(q, categoryId, status, pageable),
                "Products retrieved");
    }

    @GetMapping("/products/search")
    public ApiResponse<?> search(@RequestParam String q,
                                 @RequestParam(required = false) UUID categoryId,
                                 @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.page(productService.search(q, categoryId, ProductStatus.ACTIVE, pageable),
                "Search results");
    }

    @GetMapping("/products/barcode/{barcode}")
    public ApiResponse<ProductResponse> byBarcode(@PathVariable String barcode) {
        return ApiResponse.ok(productService.getByBarcode(barcode));
    }

    @GetMapping("/products/{id}")
    public ApiResponse<ProductResponse> get(@PathVariable UUID id) {
        return ApiResponse.ok(productService.get(id));
    }

    @GetMapping("/admin/products")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<?> listAll(@RequestParam(required = false) String q,
                                  @RequestParam(required = false) UUID categoryId,
                                  @PageableDefault(size = 20) Pageable pageable) {
        return ApiResponse.page(productService.searchAll(q, categoryId, pageable), "Products retrieved");
    }

    @PostMapping("/admin/products")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ResponseEntity<ApiResponse<ProductResponse>> create(@Valid @RequestBody ProductRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Product created", productService.create(request)));
    }

    @PutMapping("/admin/products/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','STAFF')")
    public ApiResponse<ProductResponse> update(@PathVariable UUID id,
                                               @Valid @RequestBody ProductRequest request) {
        return ApiResponse.ok("Product updated", productService.update(id, request));
    }

    @DeleteMapping("/admin/products/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> delete(@PathVariable UUID id) {
        productService.delete(id);
        return ApiResponse.ok("Product discontinued");
    }
}
