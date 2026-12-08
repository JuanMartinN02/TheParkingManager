package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.VisitorPass;

import java.time.Instant;
import java.util.UUID;

// Times are exact moments (sent as UTC, e.g. "2026-12-09T03:40:00Z"); the screens show them in Houston time
public record VisitorPassResponse(UUID id, UUID apartmentId, String unitNumber, String plate, String make, String color,
                                  Instant createdAt, Instant expiresAt, String createdByEmail) {

    public static VisitorPassResponse from(VisitorPass pass) {
        return new VisitorPassResponse(pass.getId(), pass.getApartment().getId(), pass.getApartment().getUnitNumber(),
                pass.getPlate(), pass.getMake(), pass.getColor(), pass.getCreatedAt(), pass.getExpiresAt(),
                pass.getCreatedBy().getEmail());
    }
}