package com.smartcart.cart;

import com.smartcart.common.UuidEntity;
import com.smartcart.session.ShoppingSession;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "shopping_carts")
public class ShoppingCart extends UuidEntity {

    public enum Status { ACTIVE, CHECKOUT, CONVERTED, ABANDONED }

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shopping_session_id", nullable = false, unique = true)
    private ShoppingSession shoppingSession;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.ACTIVE;

    @OneToMany(mappedBy = "cart", fetch = FetchType.LAZY)
    private List<CartItem> items = new ArrayList<>();
    public ShoppingSession getShoppingSession() {
        return shoppingSession;
    }
    public void setShoppingSession(ShoppingSession shoppingSession) {
        this.shoppingSession = shoppingSession;
    }

    public Status getStatus() {
        return status;
    }
    public void setStatus(Status status) {
        this.status = status;
    }

    public List<CartItem> getItems() {
        return this.items;
    }
    public void setItems(List<CartItem> items) {
        this.items = items;
    }
}
