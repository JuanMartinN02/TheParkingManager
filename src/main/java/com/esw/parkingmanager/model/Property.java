package com.esw.parkingmanager.model;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
public class Property {
    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false)
    private String name;

    // Integer, not int: a missing value must be rejected, not turned into 0
    @Column(nullable = false)
    private Integer visitorSpotCapacity;

    @Column(nullable = false)
    private Integer permitSpotCapacity;

    @Column(nullable = false)
    private Integer visitorPassDurationHours;

    // When the current map was uploaded, null = no map. The image itself is in PropertyMap, so loading a property never loads it
    private Instant mapUploadedAt;

    public Property() {
    }

    public UUID getId() { return id; }

    public String getName() { return name; }

    public void setName(String name) { this.name = name; }

    public Integer getVisitorSpotCapacity() { return visitorSpotCapacity; }

    public void setVisitorSpotCapacity(Integer visitorSpotCapacity) { this.visitorSpotCapacity = visitorSpotCapacity; }

    public Integer getPermitSpotCapacity() {
        return permitSpotCapacity;
    }

    public void setPermitSpotCapacity(Integer permitSpotCapacity) {
        this.permitSpotCapacity = permitSpotCapacity;
    }

    public Integer getVisitorPassDurationHours() {
        return visitorPassDurationHours;
    }

    public void setVisitorPassDurationHours(Integer visitorPassDurationHours) {
        this.visitorPassDurationHours = visitorPassDurationHours;
    }

    public Instant getMapUploadedAt() {
        return mapUploadedAt;
    }

    public void setMapUploadedAt(Instant mapUploadedAt) {
        this.mapUploadedAt = mapUploadedAt;
    }
}