package com.smartcart.product.dto;

import com.smartcart.category.Category;
import com.smartcart.product.Product;
import com.smartcart.product.ProductStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProductRequest(
        @NotBlank @Size(max = 200) String productName,
        String description,
        @NotBlank @Size(max = 60) String sku,
        @Size(max = 60) String barcode,
        @NotNull UUID categoryId,
        @Size(max = 120) String brand,
        @NotNull @DecimalMin("0.00") BigDecimal price,
        @DecimalMin("0.00") BigDecimal discountPrice,
        @Size(max = 500) String imageUrl,
        @DecimalMin("0.00") BigDecimal calories,
        @DecimalMin("0.00") BigDecimal protein,
        @DecimalMin("0.00") BigDecimal carbohydrates,
        @DecimalMin("0.00") BigDecimal sugar,
        @DecimalMin("0.00") BigDecimal fat,
        @Size(max = 60) String servingSize,
        List<@Size(max = 40) String> tags,
        ProductStatus status
) {
    public Product toEntity(Category category) {
        Product p = new Product();
        applyTo(p, category);
        return p;
    }

    public void applyTo(Product p, Category category) {
        p.setProductName(productName.trim());
        p.setDescription(description);
        p.setSku(sku.trim());
        p.setBarcode(barcode != null && !barcode.isBlank() ? barcode.trim() : null);
        p.setCategory(category);
        p.setBrand(brand);
        p.setPrice(price);
        p.setDiscountPrice(discountPrice);
        p.setImageUrl(imageUrl);
        p.setCalories(calories);
        p.setProtein(protein);
        p.setCarbohydrates(carbohydrates);
        p.setSugar(sugar);
        p.setFat(fat);
        p.setServingSize(servingSize);
        p.setTags(tags != null ? List.copyOf(tags) : List.of());
        p.setStatus(status != null ? status : ProductStatus.ACTIVE);
    }

    public record ProductResponse(
            UUID id,
            String productName,
            String name,
            String description,
            String sku,
            String barcode,
            UUID categoryId,
            String categoryName,
            String brand,
            BigDecimal price,
            BigDecimal discountPrice,
            /** Effective sell price (discount when present). */
            BigDecimal effectivePrice,
            long priceMinor,
            long effectivePriceMinor,
            String currency,
            String imageUrl,
            BigDecimal calories,
            BigDecimal protein,
            BigDecimal carbohydrates,
            BigDecimal sugar,
            BigDecimal fat,
            String servingSize,
            Nutrition nutrition,
            List<String> tags,
            String status,
            boolean inStock,
            Instant createdAt,
            Instant updatedAt
    ) {
        public record Nutrition(BigDecimal calories, BigDecimal proteinG, BigDecimal carbsG,
                                BigDecimal fatG, BigDecimal sugarG) {
            static Nutrition from(Product p) {
                if (p.getCalories() == null && p.getProtein() == null && p.getCarbohydrates() == null
                        && p.getFat() == null && p.getSugar() == null) {
                    return null;
                }
                return new Nutrition(p.getCalories(), p.getProtein(), p.getCarbohydrates(),
                        p.getFat(), p.getSugar());
            }
        }

        public static ProductResponse from(Product p) {
            BigDecimal effective = p.getDiscountPrice() != null ? p.getDiscountPrice() : p.getPrice();
            return new ProductResponse(
                    p.getId(), p.getProductName(), p.getProductName(), p.getDescription(),
                    p.getSku(), p.getBarcode(),
                    p.getCategory() != null ? p.getCategory().getId() : null,
                    p.getCategory() != null ? p.getCategory().getName() : null,
                    p.getBrand(), p.getPrice(), p.getDiscountPrice(), effective,
                    toMinor(p.getPrice()), toMinor(effective), "INR", p.getImageUrl(),
                    p.getCalories(), p.getProtein(), p.getCarbohydrates(), p.getSugar(), p.getFat(),
                    p.getServingSize(), Nutrition.from(p), p.getTags(), p.getStatus().name(),
                    p.getStatus() == ProductStatus.ACTIVE, p.getCreatedAt(), p.getUpdatedAt());
        }

        private static long toMinor(BigDecimal amount) {
            return amount == null ? 0
                    : amount.movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValueExact();
        }
    }
}
