package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.VisitorPass;

import java.time.Instant;

// What the driver needs about a pass: the car the resident described, and until when it's covered
public record VisitorPassSummary(String make, String color, Instant expiresAt) {

    public static VisitorPassSummary from(VisitorPass pass) {
        return new VisitorPassSummary(pass.getMake(), pass.getColor(), pass.getExpiresAt());
    }
}