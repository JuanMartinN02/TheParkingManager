package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.AuditLog;
import com.esw.parkingmanager.model.Role;

import java.time.Instant;
import java.util.UUID;

public record AuditEntryResponse(UUID id, Instant occurredAt, String actorEmail, Role actorRole,
                                 UUID propertyId, AuditAction action, String summary) {

    public static AuditEntryResponse from(AuditLog entry) {
        return new AuditEntryResponse(entry.getId(), entry.getOccurredAt(), entry.getActorEmail(), entry.getActorRole(),
                entry.getPropertyId(), entry.getAction(), entry.getSummary());
    }
}