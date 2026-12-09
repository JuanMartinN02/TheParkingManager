package com.esw.parkingmanager.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// One pasted line: Unit | Name | Email | Phone. The unit number, not an id, because that's what the spreadsheet has
public record BulkResidentRow(@NotBlank String unitNumber,
                              @NotBlank @Size(max = 100) String name,
                              @NotBlank @Email String email,
                              String phone) {
}