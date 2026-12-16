package com.smartcart.trolley;

import com.smartcart.exception.ApiException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.store.Store;
import com.smartcart.store.StoreService;
import com.smartcart.trolley.dto.PositionUpdateRequest;
import com.smartcart.trolley.dto.TrolleyRequest;
import com.smartcart.trolley.dto.TrolleyResponse;
import com.smartcart.trolley.dto.TrolleyUpdateRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class TrolleyService {

    private final TrolleyRepository trolleyRepository;
    private final StoreService storeService;

    public TrolleyService(TrolleyRepository trolleyRepository, StoreService storeService) {
        this.trolleyRepository = trolleyRepository;
        this.storeService = storeService;
    }

    @Transactional(readOnly = true)
    public Page<TrolleyResponse> list(UUID storeId, Pageable pageable) {
        Page<Trolley> page = storeId != null
                ? trolleyRepository.findAll(
                        (root, q, cb) -> cb.equal(root.get("store").get("id"), storeId), pageable)
                : trolleyRepository.findAll(pageable);
        // fetch store eagerly per page to avoid N+1 on storeName
        page.forEach(t -> t.getStore().getStoreName());
        return page.map(TrolleyResponse::from);
    }

    @Transactional(readOnly = true)
    public List<TrolleyResponse> listByStore(UUID storeId) {
        return trolleyRepository.findByStoreId(storeId).stream()
                .map(TrolleyResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public TrolleyResponse get(UUID id) {
        return TrolleyResponse.from(find(id));
    }

    @Transactional
    public TrolleyResponse create(TrolleyRequest request) {
        Store store = storeService.require(request.storeId());
        if (trolleyRepository.existsByStoreIdAndTrolleyCode(store.getId(), request.trolleyCode().trim())) {
            throw ApiException.conflict("Trolley code already exists in this store");
        }
        Trolley trolley = new Trolley();
        trolley.setTrolleyCode(request.trolleyCode().trim());
        trolley.setStore(store);
        trolley.setStatus(request.status() != null ? request.status() : TrolleyStatus.AVAILABLE);
        trolley.setHardwareIdentifier(request.hardwareIdentifier());
        return TrolleyResponse.from(trolleyRepository.save(trolley));
    }

    @Transactional
    public TrolleyResponse update(UUID id, TrolleyUpdateRequest request) {
        Trolley trolley = find(id);
        if (request.status() != null) {
            trolley.setStatus(request.status());
        }
        if (request.hardwareIdentifier() != null) {
            trolley.setHardwareIdentifier(request.hardwareIdentifier());
        }
        return TrolleyResponse.from(trolleyRepository.save(trolley));
    }

    @Transactional
    public TrolleyResponse updatePosition(UUID id, PositionUpdateRequest request) {
        Trolley trolley = find(id);
        trolley.setPositionX(request.x());
        trolley.setPositionY(request.y());
        trolley.setPositionZ(request.z());
        trolley.setHeading(request.heading());
        trolley.setMovementStatus(request.movementStatus());
        trolley.setPositionUpdatedAt(Instant.now());
        trolley.setLastSeenAt(Instant.now());
        return TrolleyResponse.from(trolleyRepository.save(trolley));
    }

    public Trolley find(UUID id) {
        return trolleyRepository.findWithStore(id)
                .orElseThrow(() -> new ResourceNotFoundException("Trolley", id));
    }
}
