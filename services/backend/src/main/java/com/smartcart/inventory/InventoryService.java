package com.smartcart.inventory;

import com.smartcart.exception.ApiException;
import com.smartcart.exception.BusinessException;
import com.smartcart.exception.ResourceNotFoundException;
import com.smartcart.inventory.dto.InventoryAdjustmentRequest;
import com.smartcart.inventory.dto.InventoryRequest;
import com.smartcart.inventory.dto.InventoryResponse;
import com.smartcart.product.Product;
import com.smartcart.product.ProductService;
import com.smartcart.store.Store;
import com.smartcart.store.StoreService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class InventoryService {

    private final InventoryRepository inventoryRepository;
    private final InventoryAdjustmentRepository adjustmentRepository;
    private final StoreService storeService;
    private final ProductService productService;

    public InventoryService(InventoryRepository inventoryRepository,
                            InventoryAdjustmentRepository adjustmentRepository,
                            StoreService storeService,
                            ProductService productService) {
        this.inventoryRepository = inventoryRepository;
        this.adjustmentRepository = adjustmentRepository;
        this.storeService = storeService;
        this.productService = productService;
    }

    @Transactional(readOnly = true)
    public Page<InventoryResponse> list(UUID storeId, Pageable pageable) {
        Page<Inventory> page = storeId != null
                ? inventoryRepository.findByStoreId(storeId, pageable)
                : inventoryRepository.findAll(pageable);
        return page.map(InventoryResponse::from);
    }

    /** All stock rows for one store — public read for the customer app. */
    @Transactional(readOnly = true)
    public List<InventoryResponse> listForStore(UUID storeId) {
        return inventoryRepository.findByStoreId(storeId).stream()
                .map(InventoryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InventoryResponse> lowStock(UUID storeId) {
        List<Inventory> items = storeId != null
                ? inventoryRepository.findLowStockByStore(storeId)
                : inventoryRepository.findLowStock();
        return items.stream().map(InventoryResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public InventoryResponse get(UUID id) {
        return InventoryResponse.from(find(id));
    }

    @Transactional
    public InventoryResponse upsert(InventoryRequest request) {
        Store store = storeService.require(request.storeId());
        Product product = productService.find(request.productId());
        Inventory inv = inventoryRepository.findByStoreIdAndProductId(store.getId(), product.getId())
                .orElseGet(() -> {
                    Inventory i = new Inventory();
                    i.setStore(store);
                    i.setProduct(product);
                    return i;
                });
        if (request.availableQuantity() != null) {
            inv.setAvailableQuantity(request.availableQuantity());
        }
        if (request.reservedQuantity() != null) {
            inv.setReservedQuantity(request.reservedQuantity());
        }
        if (request.reorderLevel() != null) {
            inv.setReorderLevel(request.reorderLevel());
        }
        validateQuantities(inv);
        return InventoryResponse.from(inventoryRepository.save(inv));
    }

    @Transactional
    public InventoryResponse update(UUID id, InventoryRequest request) {
        Inventory inv = find(id);
        if (request.availableQuantity() != null) {
            inv.setAvailableQuantity(request.availableQuantity());
        }
        if (request.reservedQuantity() != null) {
            inv.setReservedQuantity(request.reservedQuantity());
        }
        if (request.reorderLevel() != null) {
            inv.setReorderLevel(request.reorderLevel());
        }
        validateQuantities(inv);
        return InventoryResponse.from(inventoryRepository.save(inv));
    }

    /** Apply a signed stock delta transactionally with an audit record. */
    @Transactional
    public InventoryResponse adjust(UUID id, InventoryAdjustmentRequest request) {
        Inventory inv = find(id);
        int updated = inv.getAvailableQuantity() + request.delta();
        if (updated < 0) {
            throw new BusinessException("Adjustment would result in negative stock");
        }
        inv.setAvailableQuantity(updated);
        Inventory saved = inventoryRepository.save(inv);

        InventoryAdjustment adj = new InventoryAdjustment();
        adj.setInventory(saved);
        adj.setDelta(request.delta());
        adj.setReason(request.reason());
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        adj.setCreatedBy(auth != null ? auth.getName() : null);
        adjustmentRepository.save(adj);
        return InventoryResponse.from(saved);
    }

    /** Check sellable quantity for cart/order flows. Returns -1 when the
     *  product has no inventory record (stock not tracked for that store). */
    @Transactional(readOnly = true)
    public int availableFor(UUID storeId, UUID productId) {
        return inventoryRepository.findByStoreIdAndProductId(storeId, productId)
                .map(Inventory::getAvailableQuantity)
                .orElse(-1);
    }

    public Inventory find(UUID id) {
        return inventoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory item", id));
    }

    private void validateQuantities(Inventory inv) {
        if (inv.getAvailableQuantity() < 0 || inv.getReservedQuantity() < 0 || inv.getReorderLevel() < 0) {
            throw ApiException.badRequest("Quantities must be non-negative");
        }
    }
}
