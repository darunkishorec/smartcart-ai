package com.smartcart.store;

import com.smartcart.exception.ApiException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.store.dto.StoreRequest;
import com.smartcart.store.dto.StoreRequest.StoreResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class StoreService {

    private final StoreRepository storeRepository;

    public StoreService(StoreRepository storeRepository) {
        this.storeRepository = storeRepository;
    }

    @Transactional(readOnly = true)
    public Page<StoreResponse> list(Pageable pageable) {
        return storeRepository.findAll(pageable).map(StoreResponse::from);
    }

    @Transactional(readOnly = true)
    public StoreResponse get(UUID id) {
        return StoreResponse.from(find(id));
    }

    @Transactional
    public StoreResponse create(StoreRequest request) {
        return StoreResponse.from(storeRepository.save(request.toEntity()));
    }

    @Transactional
    public StoreResponse update(UUID id, StoreRequest request) {
        Store store = find(id);
        request.applyTo(store);
        return StoreResponse.from(storeRepository.save(store));
    }

    public Store require(UUID id) {
        return find(id);
    }

    private Store find(UUID id) {
        return storeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Store", id));
    }
}
