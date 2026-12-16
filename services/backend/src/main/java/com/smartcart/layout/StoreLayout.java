package com.smartcart.layout;

import com.smartcart.common.UuidEntity;
import com.smartcart.store.Store;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * A versioned store floor plan. Coordinates follow the frontend layout
 * contract (meters, origin at store corner, x→east, y→south): aisles are
 * centerline corridors and shelves sit beside them.
 */
@Entity
@Table(name = "store_layouts", uniqueConstraints =
        @UniqueConstraint(name = "uq_layout_store_name", columnNames = {"store_id", "layout_name"}))
public class StoreLayout extends UuidEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @Column(name = "layout_name", nullable = false, length = 160)
    private String layoutName;

    @Column(nullable = false)
    private int version = 1;

    /** Floor width in meters (x axis). */
    @Column(nullable = false)
    private double width;

    /** Floor depth/length in meters (y axis). */
    @Column(name = "length", nullable = false)
    private double length;

    /**
     * Extensible floor metadata — currently holds pointsOfInterest
     * ({id,name,position:{x,y},kind}) plus any editor extras.
     */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "floor_configuration", columnDefinition = "jsonb")
    private Map<String, Object> floorConfiguration = new LinkedHashMap<>();

    @Column(name = "is_published", nullable = false)
    private boolean published = false;
    public Store getStore() {
        return store;
    }
    public void setStore(Store store) {
        this.store = store;
    }

    public String getLayoutName() {
        return layoutName;
    }
    public void setLayoutName(String layoutName) {
        this.layoutName = layoutName;
    }

    public int getVersion() {
        return version;
    }
    public void setVersion(int version) {
        this.version = version;
    }

    public double getWidth() {
        return width;
    }
    public void setWidth(double width) {
        this.width = width;
    }

    public double getLength() {
        return length;
    }
    public void setLength(double length) {
        this.length = length;
    }

    public boolean isPublished() {
        return published;
    }
    public void setPublished(boolean published) {
        this.published = published;
    }

    public Map<String, Object> getFloorConfiguration() {
        return this.floorConfiguration;
    }
    public void setFloorConfiguration(Map<String, Object> floorConfiguration) {
        this.floorConfiguration = floorConfiguration;
    }
}
