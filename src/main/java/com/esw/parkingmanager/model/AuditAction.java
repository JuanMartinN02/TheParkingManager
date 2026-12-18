package com.esw.parkingmanager.model;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

// Every kind of admin change the audit log records. Each one must name its category, so a new action can't be forgotten in the filters
public enum AuditAction {
    PROPERTY_CREATED(AuditCategory.PROPERTIES),
    PROPERTY_UPDATED(AuditCategory.PROPERTIES),
    MAP_UPLOADED(AuditCategory.PROPERTIES),
    MAP_REMOVED(AuditCategory.PROPERTIES),
    APARTMENT_CREATED(AuditCategory.APARTMENTS),
    APARTMENTS_PASTED(AuditCategory.APARTMENTS),
    APARTMENT_UPDATED(AuditCategory.APARTMENTS),
    APARTMENT_MOVED_OUT(AuditCategory.APARTMENTS),
    APARTMENT_MOVED_IN(AuditCategory.APARTMENTS),
    APARTMENT_DELETED(AuditCategory.APARTMENTS),
    VEHICLE_ADDED(AuditCategory.CARS),
    VEHICLE_REMOVED(AuditCategory.CARS),
    PARKING_GIVEN(AuditCategory.PARKING),
    PARKING_RENEWED(AuditCategory.PARKING),
    PARKING_REMOVED(AuditCategory.PARKING),
    SPOT_CREATED(AuditCategory.SPOTS),
    SPOTS_PASTED(AuditCategory.SPOTS),
    SPOT_DELETED(AuditCategory.SPOTS),
    VISITOR_PASS_CREATED(AuditCategory.VISITOR_PASSES),
    VISITOR_PASS_CANCELLED(AuditCategory.VISITOR_PASSES),
    ACCOUNT_CREATED(AuditCategory.ACCOUNTS),
    RESIDENTS_PASTED(AuditCategory.ACCOUNTS),
    ACCOUNT_DEACTIVATED(AuditCategory.ACCOUNTS),
    ACCOUNT_REACTIVATED(AuditCategory.ACCOUNTS),
    CREDENTIALS_SENT(AuditCategory.ACCOUNTS);

    private final AuditCategory category;

    AuditAction(AuditCategory category) {
        this.category = category;
    }

    public AuditCategory getCategory() {
        return category;
    }

    public static Set<AuditAction> inCategory(AuditCategory category) {
        return Arrays.stream(values())
                .filter(action -> action.category == category)
                .collect(Collectors.toSet());
    }
}