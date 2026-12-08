package com.esw.parkingmanager.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

// One phone format in the database, whatever way the admin typed it
public final class PhoneNormalizer {

    private PhoneNormalizer() {
    }

    public static String normalize(String phone) {
        // Phone is optional
        if (phone == null || phone.isBlank()) {
            return null;
        }

        String digits = phone.replaceAll("[^0-9]", "");

        // "+1 832 944 3175": the 1 is the US country code, not part of the number
        if (digits.length() == 11 && digits.startsWith("1")) {
            digits = digits.substring(1);
        }

        if (digits.length() != 10) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phone must be a US number with 10 digits");
        }
        return digits;
    }
}