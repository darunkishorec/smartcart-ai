package com.smartcart.trolley;

import com.smartcart.common.UuidEntity;
import com.smartcart.store.Store;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;

@Entity
@Table(name = "trolleys", uniqueConstraints =
        @UniqueConstraint(name = "uq_trolleys_store_code", columnNames = {"store_id", "trolley_code"}))
public class Trolley extends UuidEntity {

    @Column(name = "trolley_code", nullable = false, length = 40)
    private String trolleyCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TrolleyStatus status = TrolleyStatus.AVAILABLE;

    @Column(name = "hardware_identifier", length = 120)
    private String hardwareIdentifier;

    @Column(name = "last_seen_at")
    private Instant lastSeenAt;

    // Live position contract (meters, store-local coordinates — same
    // convention as the isometric map: x→east, y→south, z=height).
    @Column(name = "position_x")
    private Double positionX;

    @Column(name = "position_y")
    private Double positionY;

    @Column(name = "position_z")
    private Double positionZ;

    /** Heading in radians (atan2(dy, dx) in world x/y). */
    @Column(name = "heading")
    private Double heading;

    @Column(name = "movement_status", length = 20)
    private String movementStatus;

    @Column(name = "position_updated_at")
    private Instant positionUpdatedAt;
    public String getTrolleyCode() {
        return trolleyCode;
    }
    public void setTrolleyCode(String trolleyCode) {
        this.trolleyCode = trolleyCode;
    }

    public Store getStore() {
        return store;
    }
    public void setStore(Store store) {
        this.store = store;
    }

    public TrolleyStatus getStatus() {
        return status;
    }
    public void setStatus(TrolleyStatus status) {
        this.status = status;
    }

    public String getHardwareIdentifier() {
        return hardwareIdentifier;
    }
    public void setHardwareIdentifier(String hardwareIdentifier) {
        this.hardwareIdentifier = hardwareIdentifier;
    }

    public Instant getLastSeenAt() {
        return lastSeenAt;
    }
    public void setLastSeenAt(Instant lastSeenAt) {
        this.lastSeenAt = lastSeenAt;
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

    public Double getHeading() {
        return heading;
    }
    public void setHeading(Double heading) {
        this.heading = heading;
    }

    public String getMovementStatus() {
        return movementStatus;
    }
    public void setMovementStatus(String movementStatus) {
        this.movementStatus = movementStatus;
    }

    public Instant getPositionUpdatedAt() {
        return positionUpdatedAt;
    }
    public void setPositionUpdatedAt(Instant positionUpdatedAt) {
        this.positionUpdatedAt = positionUpdatedAt;
    }
}
