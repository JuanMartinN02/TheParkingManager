package com.esw.parkingmanager.dto;

import java.util.UUID;

// assigned = spots an apartment holds today. spots - assigned = free spots
public record PropertySpotCounts(UUID propertyId, long spots, long assigned) {
}