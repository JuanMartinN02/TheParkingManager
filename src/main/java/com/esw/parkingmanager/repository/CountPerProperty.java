package com.esw.parkingmanager.repository;

import java.util.UUID;

// One row of a "how many per property" query. Long, not long: COUNT gives a Long and the query fills it as is
public record CountPerProperty(UUID propertyId, Long count) {
}