package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.Role;
import com.esw.parkingmanager.model.Vehicle;
import jakarta.validation.constraints.*;

public record VehicleRequest(@NotBlank String plate,
                             @NotBlank String make,
                             String model,
                             // Optional, but still catches typos like 20219 or 219 when it's filled in
                             @Min(1900) @Max(2300) Integer year,
                             String color, @Size(max = 200) String notes) {

    /* toEntity() only copies the allowed fields.
    The entity it builds has no property, no apartment and the default status.
    The service then sets those from the URL and the database, as it already does. */
    public Vehicle toEntity() {
        Vehicle vehicle = new Vehicle();
        vehicle.setPlate(plate);
        vehicle.setMake(make);
        vehicle.setModel(blankToNull(model));
        vehicle.setYear(year);
        vehicle.setColor(blankToNull(color));
        vehicle.setNotes(blankToNull(notes));
        return vehicle;
    }

    // Notes are what tow drivers trust on the plate check (sticker type and number), so only admins write them.
    // A resident's notes are dropped, not refused: the rest of the car is still fine to save
    public Vehicle toEntityFor(Role creator) {
        Vehicle vehicle = toEntity();
        if (creator == Role.RESIDENT) {
            vehicle.setNotes(null);
        }
        return vehicle;
    }

    // An empty form field arrives as "", stored as null so "not recorded" has only one meaning
    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}