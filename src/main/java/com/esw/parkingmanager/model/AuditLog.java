package com.esw.parkingmanager.model;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

// One admin change: who, when, what. Append-only: built once through the constructor, no setters.
// Copies of the actor and ids, not links: what a record talks about may be deleted later, the record must stay readable
@Entity
public class AuditLog {

    public static final int MAX_SUMMARY = 500;

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false)
    private Instant occurredAt;

    @Column(nullable = false)
    private UUID actorId;

    @Column(nullable = false)
    private String actorEmail;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role actorRole;

    // Null for changes outside any property (e.g. an operator account)
    private UUID propertyId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AuditAction action;

    @Column(nullable = false, length = MAX_SUMMARY)
    private String summary;

    // JPA needs an empty constructor to load rows. Protected: nobody else should use it
    protected AuditLog() {
    }

    public AuditLog(Instant occurredAt, UUID actorId, String actorEmail, Role actorRole,
                    UUID propertyId, AuditAction action, String summary) {
        this.occurredAt = occurredAt;
        this.actorId = actorId;
        this.actorEmail = actorEmail;
        this.actorRole = actorRole;
        this.propertyId = propertyId;
        this.action = action;
        this.summary = summary;
    }

    public UUID getId() { return id; }
    public Instant getOccurredAt() { return occurredAt; }
    public UUID getActorId() { return actorId; }
    public String getActorEmail() { return actorEmail; }
    public Role getActorRole() { return actorRole; }
    public UUID getPropertyId() { return propertyId; }
    public AuditAction getAction() { return action; }
    public String getSummary() { return summary; }
}