package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ParkingAuthorization;
import com.esw.parkingmanager.model.ParkingSpot;

import java.time.LocalDate;
import java.util.UUID;

// One row of the spots list. apartmentId and unitNumber are null when the spot is free.
// For a taken spot, validUntil null means "no expiry", so check apartmentId to know if it's free
public record SpotOverview(UUID id, String label, UUID apartmentId, String unitNumber, LocalDate validUntil) {

    public static SpotOverview from(ParkingSpot spot, ParkingAuthorization holder) {
        if (holder == null) {
            return new SpotOverview(spot.getId(), spot.getLabel(), null, null, null);
        }
        Apartment apartment = holder.getApartment();
        return new SpotOverview(spot.getId(), spot.getLabel(), apartment.getId(), apartment.getUnitNumber(),
                holder.getValidUntil());
    }
}