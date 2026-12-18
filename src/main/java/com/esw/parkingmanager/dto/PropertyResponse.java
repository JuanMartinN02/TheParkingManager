package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.Property;

import java.time.Instant;
import java.util.UUID;

// mapUploadedAt null = no map. The screens also use it as the map's version, so a new map is a new image URL
public record PropertyResponse(UUID id, String name, Integer visitorSpotCapacity, Integer permitSpotCapacity,
                               Integer visitorPassDurationHours, Instant mapUploadedAt) {

    public static PropertyResponse from(Property property) {
        return new PropertyResponse(property.getId(), property.getName(), property.getVisitorSpotCapacity(),
                property.getPermitSpotCapacity(), property.getVisitorPassDurationHours(), property.getMapUploadedAt());
    }
}