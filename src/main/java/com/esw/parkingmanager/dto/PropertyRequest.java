package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.Property;
import jakarta.validation.constraints.*;

public record PropertyRequest(@NotBlank String name,
                              @NotNull @PositiveOrZero Integer visitorSpotCapacity,
                              @NotNull @PositiveOrZero Integer permitSpotCapacity,
                              @NotNull @Positive Integer visitorPassDurationHours) {

    /* toEntity() only copies the allowed fields.
    The map is not one of them: it has its own upload endpoint. */
    public Property toEntity() {
        Property property = new Property();
        property.setName(name);
        property.setVisitorSpotCapacity(visitorSpotCapacity);
        property.setPermitSpotCapacity(permitSpotCapacity);
        property.setVisitorPassDurationHours(visitorPassDurationHours);
        return property;
    }
}