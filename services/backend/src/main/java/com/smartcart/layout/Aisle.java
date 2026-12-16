package com.smartcart.layout;

import com.smartcart.common.UuidEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Aisle corridor. Matches the frontend contract: an aisle has an
 * orientation and a centerline offset (meters from the west/north wall)
 * plus a length measured from the 4 m entrance margin.
 */
@Entity
@Table(name = "aisles", uniqueConstraints =
        @UniqueConstraint(name = "uq_aisle_layout_code", columnNames = {"layout_id", "aisle_code"}))
public class Aisle extends UuidEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "layout_id", nullable = false)
    private StoreLayout layout;

    @Column(name = "aisle_code", nullable = false, length = 40)
    private String aisleCode;

    @Column(nullable = false, length = 160)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private AisleOrientation orientation;

    /** Centerline offset in meters from the store's west (vertical) or
     *  north (horizontal) wall. */
    @Column(nullable = false)
    private double offset;

    /** Corridor length in meters, starting at the 4 m perimeter margin. */
    @Column(nullable = false)
    private double length;
    public StoreLayout getLayout() {
        return layout;
    }
    public void setLayout(StoreLayout layout) {
        this.layout = layout;
    }

    public String getAisleCode() {
        return aisleCode;
    }
    public void setAisleCode(String aisleCode) {
        this.aisleCode = aisleCode;
    }

    public String getName() {
        return name;
    }
    public void setName(String name) {
        this.name = name;
    }

    public AisleOrientation getOrientation() {
        return orientation;
    }
    public void setOrientation(AisleOrientation orientation) {
        this.orientation = orientation;
    }

    public double getOffset() {
        return offset;
    }
    public void setOffset(double offset) {
        this.offset = offset;
    }

    public double getLength() {
        return length;
    }
    public void setLength(double length) {
        this.length = length;
    }
}
