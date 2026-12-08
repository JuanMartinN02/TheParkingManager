package com.esw.parkingmanager.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record BulkResidentRequest(@NotNull List<@NotNull @Valid BulkResidentRow> residents) {
}