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
 * Shelf face beside an aisle. positionAlong is meters from the aisle
 * start (after the 4 m margin); facing is the direction the product face
 * looks toward the aisle corridor.
 */
@Entity
@Table(name = "shelves", uniqueConstraints =
        @UniqueConstraint(name = "uq_shelf_aisle_code", columnNames = {"aisle_id", "shelf_code"}))
public class Shelf extends UuidEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "aisle_id", nullable = false)
    private Aisle aisle;

    @Column(name = "shelf_code", nullable = false, length = 40)
    private String shelfCode;

    @Column(length = 160)
    private String name;

    @Column(name = "position_along", nullable = false)
    private double positionAlong;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private ShelfFacing facing;

    // Physical dimensions (meters) — defaults mirror the shared
    // layout-engine constants SHELF_LENGTH/HEIGHT/DEPTH.
    @Column(nullable = false)
    private double width = 2.4;

    @Column(nullable = false)
    private double height = 1.6;

    @Column(nullable = false)
    private double depth = 0.9;

    @Column(nullable = false)
    private double rotation = 0;
    public Aisle getAisle() {
        return aisle;
    }
    public void setAisle(Aisle aisle) {
        this.aisle = aisle;
    }

    public String getShelfCode() {
        return shelfCode;
    }
    public void setShelfCode(String shelfCode) {
        this.shelfCode = shelfCode;
    }

    public String getName() {
        return name;
    }
    public void setName(String name) {
        this.name = name;
    }

    public double getPositionAlong() {
        return positionAlong;
    }
    public void setPositionAlong(double positionAlong) {
        this.positionAlong = positionAlong;
    }

    public ShelfFacing getFacing() {
        return facing;
    }
    public void setFacing(ShelfFacing facing) {
        this.facing = facing;
    }

    public double getWidth() {
        return width;
    }
    public void setWidth(double width) {
        this.width = width;
    }

    public double getHeight() {
        return height;
    }
    public void setHeight(double height) {
        this.height = height;
    }

    public double getDepth() {
        return depth;
    }
    public void setDepth(double depth) {
        this.depth = depth;
    }

    public double getRotation() {
        return rotation;
    }
    public void setRotation(double rotation) {
        this.rotation = rotation;
    }
}
