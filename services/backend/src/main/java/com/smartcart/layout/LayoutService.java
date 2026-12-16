package com.smartcart.layout;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcart.exception.ApiException;
import com.smartcart.exception.BusinessException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.layout.dto.LayoutDocumentRequest;
import com.smartcart.layout.dto.LayoutViewResponse;
import com.smartcart.layout.dto.LayoutViewResponse.AisleView;
import com.smartcart.layout.dto.LayoutViewResponse.Dimensions;
import com.smartcart.layout.dto.LayoutViewResponse.PointOfInterest;
import com.smartcart.layout.dto.LayoutViewResponse.ShelfView;
import com.smartcart.product.Product;
import com.smartcart.product.ProductRepository;
import com.smartcart.store.Store;
import com.smartcart.store.StoreService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class LayoutService {

    private final StoreLayoutRepository layoutRepository;
    private final AisleRepository aisleRepository;
    private final ShelfRepository shelfRepository;
    private final ProductLocationRepository locationRepository;
    private final ProductRepository productRepository;
    private final StoreService storeService;
    private final ObjectMapper objectMapper;

    public LayoutService(StoreLayoutRepository layoutRepository, AisleRepository aisleRepository,
                         ShelfRepository shelfRepository,
                         ProductLocationRepository locationRepository,
                         ProductRepository productRepository,
                         StoreService storeService, ObjectMapper objectMapper) {
        this.layoutRepository = layoutRepository;
        this.aisleRepository = aisleRepository;
        this.shelfRepository = shelfRepository;
        this.locationRepository = locationRepository;
        this.productRepository = productRepository;
        this.storeService = storeService;
        this.objectMapper = objectMapper;
    }

    // ------------------------------------------------------------------ reads

    @Transactional(readOnly = true)
    public LayoutViewResponse getPublishedForStore(UUID storeId) {
        StoreLayout layout = layoutRepository.findByStoreIdAndPublishedTrue(storeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No published layout for store " + storeId));
        return toView(layout);
    }

    @Transactional(readOnly = true)
    public LayoutViewResponse get(UUID layoutId) {
        return toView(find(layoutId));
    }

    @Transactional(readOnly = true)
    public List<StoreLayout> listByStore(UUID storeId) {
        return layoutRepository.findByStoreIdOrderByLayoutNameAsc(storeId);
    }

    public StoreLayout find(UUID id) {
        return layoutRepository.findWithStore(id)
                .orElseThrow(() -> new ResourceNotFoundException("Store layout", id));
    }

    // ------------------------------------------------------------------ writes

    @Transactional
    public LayoutViewResponse create(UUID storeId, LayoutDocumentRequest doc) {
        Store store = storeService.require(storeId);
        StoreLayout layout = new StoreLayout();
        layout.setStore(store);
        layout.setLayoutName(doc.layoutName().trim());
        layout.setWidth(doc.width());
        layout.setLength(doc.length());
        layout.setFloorConfiguration(floorConfig(doc.pointsOfInterest()));
        layoutRepository.save(layout);
        replaceChildren(layout, doc);
        return toView(layoutRepository.findWithStore(layout.getId()).orElseThrow());
    }

    @Transactional
    public LayoutViewResponse update(UUID layoutId, LayoutDocumentRequest doc) {
        StoreLayout layout = find(layoutId);
        layout.setLayoutName(doc.layoutName().trim());
        layout.setWidth(doc.width());
        layout.setLength(doc.length());
        Map<String, Object> fc = new LinkedHashMap<>(
                layout.getFloorConfiguration() != null ? layout.getFloorConfiguration()
                        : Map.of());
        fc.put("pointsOfInterest", doc.pointsOfInterest() != null
                ? doc.pointsOfInterest() : List.of());
        layout.setFloorConfiguration(fc);
        clearChildren(layout);
        replaceChildren(layout, doc);
        // Content changed on a published layout → new version, matching the
        // editor's publish() semantics.
        if (layout.isPublished()) {
            layout.setVersion(layout.getVersion() + 1);
        }
        return toView(layoutRepository.save(layout));
    }

    @Transactional
    public LayoutViewResponse unpublish(UUID layoutId) {
        StoreLayout layout = find(layoutId);
        layout.setPublished(false);
        return toView(layoutRepository.save(layout));
    }

    @Transactional
    public LayoutViewResponse publish(UUID layoutId) {
        StoreLayout layout = find(layoutId);
        // Single published layout per store.
        layoutRepository.findByStoreIdAndPublishedTrue(layout.getStore().getId())
                .ifPresent(other -> {
                    if (!other.getId().equals(layout.getId())) {
                        other.setPublished(false);
                        layoutRepository.save(other);
                    }
                });
        layout.setPublished(true);
        layout.setVersion(layout.getVersion() + 1);
        return toView(layoutRepository.save(layout));
    }

    // ------------------------------------------------------- doc → entities

    private void clearChildren(StoreLayout layout) {
        List<Shelf> shelves = shelfRepository.findByAisleLayoutId(layout.getId());
        List<UUID> shelfIds = shelves.stream().map(Shelf::getId).toList();
        if (!shelfIds.isEmpty()) {
            locationRepository.deleteAll(
                    locationRepository.findByShelfIdsWithProduct(shelfIds));
        }
        shelfRepository.deleteAll(shelves);
        aisleRepository.deleteAll(aisleRepository.findByLayoutIdOrderByNameAsc(layout.getId()));
    }

    private void replaceChildren(StoreLayout layout, LayoutDocumentRequest doc) {
        Map<String, Aisle> aisleByCode = new HashMap<>();
        for (var ai : doc.aisles() != null ? doc.aisles() : List.<LayoutDocumentRequest.AisleInput>of()) {
            Aisle aisle = new Aisle();
            aisle.setLayout(layout);
            ai.applyTo(aisle);
            aisleByCode.put(aisle.getAisleCode(), aisleRepository.save(aisle));
        }
        for (var si : doc.shelves() != null ? doc.shelves() : List.<LayoutDocumentRequest.ShelfInput>of()) {
            Aisle aisle = aisleByCode.get(si.aisleCode());
            if (aisle == null) {
                throw ApiException.badRequest("Shelf references unknown aisleCode: " + si.aisleCode());
            }
            Shelf shelf = new Shelf();
            shelf.setAisle(aisle);
            shelf.setShelfCode(si.shelfCode().trim());
            shelf.setName(si.name());
            shelf.setPositionAlong(si.positionAlong() != null ? si.positionAlong() : 0);
            shelf.setFacing(si.facing());
            shelfRepository.save(shelf);

            if (si.productIds() != null) {
                int pos = 0;
                for (UUID pid : si.productIds()) {
                    Product product = productRepository.findById(pid)
                            .orElseThrow(() -> new ResourceNotFoundException("Product", pid));
                    ProductLocation loc = new ProductLocation();
                    loc.setProduct(product);
                    loc.setShelf(shelf);
                    loc.setShelfPosition(pos++);
                    locationRepository.save(loc);
                }
            }
        }
    }

    private Map<String, Object> floorConfig(List<PointOfInterest> pois) {
        Map<String, Object> fc = new LinkedHashMap<>();
        fc.put("pointsOfInterest", pois != null ? pois : List.of());
        return fc;
    }

    // ------------------------------------------------------------- view DTO

    private LayoutViewResponse toView(StoreLayout layout) {
        List<Aisle> aisles = aisleRepository.findByLayoutIdOrderByNameAsc(layout.getId());
        List<Shelf> shelves = shelfRepository.findByAisleLayoutId(layout.getId());
        List<UUID> shelfIds = shelves.stream().map(Shelf::getId).toList();
        Map<UUID, List<ProductLocation>> locationsByShelf = shelfIds.isEmpty()
                ? Map.of()
                : locationRepository.findByShelfIdsWithProduct(shelfIds).stream()
                        .collect(Collectors.groupingBy(pl -> pl.getShelf().getId()));

        List<AisleView> aisleViews = aisles.stream()
                .map(a -> new AisleView(a.getId(), a.getAisleCode(), a.getName(),
                        LayoutViewResponseShim.orient(a.getOrientation()), a.getOffset(), a.getLength()))
                .toList();

        List<ShelfView> shelfViews = shelves.stream()
                .sorted(Comparator.comparing(Shelf::getPositionAlong))
                .map(s -> {
                    List<ProductLocation> locs = locationsByShelf
                            .getOrDefault(s.getId(), List.of()).stream()
                            .sorted(Comparator.comparingInt(ProductLocation::getShelfPosition))
                            .toList();
                    List<String> productIds = locs.stream()
                            .map(pl -> pl.getProduct().getId().toString()).toList();
                    return new ShelfView(s.getId(), s.getShelfCode(), s.getAisle().getId(),
                            s.getAisle().getAisleCode(), s.getPositionAlong(),
                            LayoutViewResponseShim.facing(s.getFacing()), productIds, s.getName());
                })
                .toList();

        return new LayoutViewResponse(layout.getId(), layout.getStore().getId(),
                layout.getLayoutName(),
                new Dimensions(layout.getWidth(), layout.getLength()),
                aisleViews, shelfViews, pointsOfInterest(layout),
                layout.getVersion(), layout.isPublished(),
                layout.getCreatedAt(), layout.getUpdatedAt());
    }

    @SuppressWarnings("unchecked")
    private List<PointOfInterest> pointsOfInterest(StoreLayout layout) {
        Map<String, Object> fc = layout.getFloorConfiguration();
        if (fc == null) {
            return List.of();
        }
        Object raw = fc.get("pointsOfInterest");
        if (!(raw instanceof List<?> list) || list.isEmpty()) {
            return List.of();
        }
        List<PointOfInterest> result = new ArrayList<>();
        for (Object item : list) {
            if (item instanceof Map<?, ?> map) {
                result.add(objectMapper.convertValue(map, PointOfInterest.class));
            }
        }
        return result;
    }

    /** Orientation/facing → lowercase strings matching the TS contract. */
    private static final class LayoutViewResponseShim {
        static String orient(AisleOrientation o) {
            return o == AisleOrientation.HORIZONTAL ? "horizontal" : "vertical";
        }

        static String facing(ShelfFacing f) {
            return f.name().toLowerCase();
        }
    }
}
