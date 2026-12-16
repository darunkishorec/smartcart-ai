package com.smartcart.layout;

import com.smartcart.exception.ApiException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.layout.dto.AisleRequest;
import com.smartcart.layout.dto.AisleResponse;
import com.smartcart.layout.dto.ShelfResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class AisleService {

    private final AisleRepository aisleRepository;
    private final ShelfRepository shelfRepository;
    private final ProductLocationRepository locationRepository;
    private final LayoutService layoutService;

    public AisleService(AisleRepository aisleRepository, ShelfRepository shelfRepository,
                        ProductLocationRepository locationRepository, LayoutService layoutService) {
        this.aisleRepository = aisleRepository;
        this.shelfRepository = shelfRepository;
        this.locationRepository = locationRepository;
        this.layoutService = layoutService;
    }

    @Transactional(readOnly = true)
    public List<AisleResponse> listByLayout(UUID layoutId) {
        layoutService.find(layoutId);
        return aisleRepository.findByLayoutIdOrderByNameAsc(layoutId).stream()
                .map(AisleResponse::from).toList();
    }

    @Transactional
    public AisleResponse create(UUID layoutId, AisleRequest request) {
        StoreLayout layout = layoutService.find(layoutId);
        if (aisleRepository.existsByLayoutIdAndAisleCode(layoutId, request.aisleCode().trim())) {
            throw ApiException.conflict("Aisle code already exists in this layout");
        }
        Aisle aisle = new Aisle();
        aisle.setLayout(layout);
        request.applyTo(aisle);
        return AisleResponse.from(aisleRepository.save(aisle));
    }

    @Transactional
    public AisleResponse update(UUID aisleId, AisleRequest request) {
        Aisle aisle = find(aisleId);
        request.applyTo(aisle);
        return AisleResponse.from(aisleRepository.save(aisle));
    }

    @Transactional
    public void delete(UUID aisleId) {
        Aisle aisle = find(aisleId);
        List<Shelf> shelves = shelfRepository.findByAisleIdOrderByPositionAlongAsc(aisleId);
        List<UUID> shelfIds = shelves.stream().map(Shelf::getId).toList();
        if (!shelfIds.isEmpty()) {
            locationRepository.deleteAll(locationRepository.findByShelfIdsWithProduct(shelfIds));
            shelfRepository.deleteAll(shelves);
        }
        aisleRepository.delete(aisle);
    }

    public Aisle find(UUID id) {
        return aisleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Aisle", id));
    }
}
