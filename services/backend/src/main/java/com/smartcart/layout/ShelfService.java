package com.smartcart.layout;

import com.smartcart.exception.ApiException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.layout.dto.LayoutViewResponse.ShelfView;
import com.smartcart.layout.dto.ProductLocationRequest;
import com.smartcart.layout.dto.ProductLocationResponse;
import com.smartcart.layout.dto.ShelfRequest;
import com.smartcart.layout.dto.ShelfResponse;
import com.smartcart.product.Product;
import com.smartcart.product.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ShelfService {

    private final ShelfRepository shelfRepository;
    private final ProductLocationRepository locationRepository;
    private final ProductRepository productRepository;
    private final AisleService aisleService;

    public ShelfService(ShelfRepository shelfRepository,
                        ProductLocationRepository locationRepository,
                        ProductRepository productRepository,
                        AisleService aisleService) {
        this.shelfRepository = shelfRepository;
        this.locationRepository = locationRepository;
        this.productRepository = productRepository;
        this.aisleService = aisleService;
    }

    @Transactional(readOnly = true)
    public List<ShelfResponse> listByAisle(UUID aisleId) {
        aisleService.find(aisleId);
        return shelfRepository.findByAisleIdOrderByPositionAlongAsc(aisleId).stream()
                .map(this::toResponse).toList();
    }

    @Transactional
    public ShelfResponse create(UUID aisleId, ShelfRequest request) {
        Aisle aisle = aisleService.find(aisleId);
        if (shelfRepository.existsByAisleIdAndShelfCode(aisleId, request.shelfCode().trim())) {
            throw ApiException.conflict("Shelf code already exists in this aisle");
        }
        Shelf shelf = new Shelf();
        shelf.setAisle(aisle);
        request.applyTo(shelf);
        return toResponse(shelfRepository.save(shelf));
    }

    @Transactional
    public ShelfResponse update(UUID shelfId, ShelfRequest request) {
        Shelf shelf = find(shelfId);
        request.applyTo(shelf);
        return toResponse(shelfRepository.save(shelf));
    }

    @Transactional
    public void delete(UUID shelfId) {
        Shelf shelf = find(shelfId);
        locationRepository.deleteByShelfId(shelfId);
        shelfRepository.delete(shelf);
    }

    // --------------------------------------------------- product locations

    @Transactional
    public ProductLocationResponse assign(UUID productId, ProductLocationRequest request) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", productId));
        Shelf shelf = find(request.shelfId());

        ProductLocation loc = locationRepository
                .findByShelfIdAndProductIdAndShelfPosition(
                        request.shelfId(), productId, request.shelfPosition())
                .orElseGet(ProductLocation::new);
        loc.setProduct(product);
        loc.setShelf(shelf);
        loc.setShelfPosition(request.shelfPosition());
        loc.setPositionX(request.positionX());
        loc.setPositionY(request.positionY());
        loc.setPositionZ(request.positionZ());
        return ProductLocationResponse.from(locationRepository.save(loc));
    }

    @Transactional(readOnly = true)
    public List<ProductLocationResponse> locationsForProduct(UUID productId) {
        return locationRepository.findByProductId(productId).stream()
                .map(ProductLocationResponse::from).toList();
    }

    @Transactional
    public void removeLocation(UUID locationId) {
        locationRepository.delete(findLocation(locationId));
    }

    public Shelf find(UUID id) {
        return shelfRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Shelf", id));
    }

    private ProductLocation findLocation(UUID id) {
        return locationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product location", id));
    }

    private ShelfResponse toResponse(Shelf s) {
        List<ProductLocation> locs = locationRepository.findByShelfId(s.getId());
        List<String> ids = locs.stream()
                .sorted(java.util.Comparator.comparingInt(ProductLocation::getShelfPosition))
                .map(pl -> pl.getProduct().getId().toString()).toList();
        return ShelfResponse.from(s, ids);
    }

    /** ShelfView helper kept for controllers needing the map shape. */
    public ShelfView shelfView(Shelf s) {
        List<String> ids = locationRepository.findByShelfId(s.getId()).stream()
                .map(pl -> pl.getProduct().getId().toString()).toList();
        return new ShelfView(s.getId(), s.getShelfCode(), s.getAisle().getId(),
                s.getAisle().getAisleCode(), s.getPositionAlong(),
                s.getFacing().name().toLowerCase(), ids, s.getName());
    }
}
