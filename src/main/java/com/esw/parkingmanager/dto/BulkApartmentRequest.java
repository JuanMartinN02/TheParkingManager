package com.esw.parkingmanager.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

// @Valid on each row: every row gets the same checks as a single apartment
public record BulkApartmentRequest(@NotNull List<@NotNull @Valid ApartmentRequest> apartments) {
}