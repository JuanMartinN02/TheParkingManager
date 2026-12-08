package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.VisitorPass;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// Typed by residents, the least trusted users of the app, so free text gets a length limit
public record VisitorPassRequest(@NotBlank String plate,
                                 @Size(max = 50) String make,
                                 @Size(max = 50) String color) {

    // Only what the visitor's car is. Times, apartment and creator are set by the service
    public VisitorPass toEntity() {
        VisitorPass pass = new VisitorPass();
        pass.setPlate(plate);
        pass.setMake(blankToNull(make));
        pass.setColor(blankToNull(color));
        return pass;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}