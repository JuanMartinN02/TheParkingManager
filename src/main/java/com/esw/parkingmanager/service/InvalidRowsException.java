package com.esw.parkingmanager.service;

import java.util.Map;

// Some rows of a bulk request are wrong. Keys look like @Valid's ("residents[3].email"),
// so the frontend handles both kinds of error the same way
public class InvalidRowsException extends RuntimeException {

    private final Map<String, String> errors;

    public InvalidRowsException(String message, Map<String, String> errors) {
        super(message);
        this.errors = errors;
    }

    public Map<String, String> getErrors() {
        return errors;
    }
}