package com.esw.parkingmanager.service;

import java.util.UUID;

// An account got a new temporary password. The plain password only lives here, never in the database
public record CredentialsIssuedEvent(UUID userId, String email, String name, String temporaryPassword) {

    // A record prints every field, so this keeps the password out of any log
    @Override
    public String toString() {
        return "CredentialsIssuedEvent[userId=" + userId + "]";
    }
}