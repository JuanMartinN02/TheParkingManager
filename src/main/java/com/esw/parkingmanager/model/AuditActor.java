package com.esw.parkingmanager.model;

import java.util.Set;

// The Activity screen's "Who" filter: which roles each choice covers
public enum AuditActor {
    ADMINS(Set.of(Role.SUPER_ADMIN, Role.PROPERTY_ADMIN)),
    RESIDENTS(Set.of(Role.RESIDENT));

    private final Set<Role> roles;

    AuditActor(Set<Role> roles) {
        this.roles = roles;
    }

    public Set<Role> roles() {
        return roles;
    }
}