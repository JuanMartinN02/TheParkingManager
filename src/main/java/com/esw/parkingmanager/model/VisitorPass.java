package com.esw.parkingmanager.model;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
public class VisitorPass {

    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne
    @JoinColumn(name = "property_id", nullable = false)
    private Property property;

    // The unit being visited
    @ManyToOne
    @JoinColumn(name = "apartment_id", nullable = false)
    private Apartment apartment;

    // Normalized like resident plates, so the driver's search finds it
    @Column(nullable = false)
    private String plate;

    private String make;

    private String color;

    @Column(nullable = false)
    private Instant createdAt;

    // Fixed when the pass is created. Changing the property's hours later doesn't move it
    @Column(nullable = false)
    private Instant expiresAt;

    @ManyToOne
    @JoinColumn(name = "created_by_id", nullable = false)
    private AppUser createdBy;

    // null = not cancelled. Passes are never deleted: they're the record if a tow is disputed
    private Instant cancelledAt;

    public VisitorPass() {
    }

    // Exact moment, not a date: a pass that ends at 9:40 PM doesn't cover the car at 9:41 PM
    public boolean isActiveAt(Instant moment) {
        return cancelledAt == null && expiresAt.isAfter(moment);
    }

    public UUID getId() { return id; }

    public Property getProperty() { return property; }
    public void setProperty(Property property) { this.property = property; }

    public Apartment getApartment() { return apartment; }
    public void setApartment(Apartment apartment) { this.apartment = apartment; }

    public String getPlate() { return plate; }
    public void setPlate(String plate) { this.plate = plate; }

    public String getMake() { return make; }
    public void setMake(String make) { this.make = make; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }

    public AppUser getCreatedBy() { return createdBy; }
    public void setCreatedBy(AppUser createdBy) { this.createdBy = createdBy; }

    public Instant getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(Instant cancelledAt) { this.cancelledAt = cancelledAt; }
}