package com.smartcart.layout;

import com.smartcart.common.UuidEntity;
import com.smartcart.product.Product;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Product placement on a shelf face. shelfPosition is the slot index
 * along the shelf (0-based); positionX/Y/Z are optional world-space
 * coordinates reserved for fine-grained placement.
 */
@Entity
@Table(name = "product_locations", uniqueConstraints =
        @UniqueConstraint(name = "uq_product_location", columnNames = {"shelf_id", "product_id", "shelf_position"}))
public class ProductLocation extends UuidEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shelf_id", nullable = false)
    private Shelf shelf;

    @Column(name = "shelf_position", nullable = false)
    private int shelfPosition = 0;

    @Column(name = "position_x")
    private Double positionX;

    @Column(name = "position_y")
    private Double positionY;

    @Column(name = "position_z")
    private Double positionZ;
    public Product getProduct() {
        return product;
    }
    public void setProduct(Product product) {
        this.product = product;
    }

    public Shelf getShelf() {
        return shelf;
    }
    public void setShelf(Shelf shelf) {
        this.shelf = shelf;
    }

    public int getShelfPosition() {
        return shelfPosition;
    }
    public void setShelfPosition(int shelfPosition) {
        this.shelfPosition = shelfPosition;
    }

    public Double getPositionX() {
        return positionX;
    }
    public void setPositionX(Double positionX) {
        this.positionX = positionX;
    }

    public Double getPositionY() {
        return positionY;
    }
    public void setPositionY(Double positionY) {
        this.positionY = positionY;
    }

    public Double getPositionZ() {
        return positionZ;
    }
    public void setPositionZ(Double positionZ) {
        this.positionZ = positionZ;
    }
}
