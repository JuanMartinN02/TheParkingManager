package com.esw.parkingmanager.model;

public enum PlateStatus {
    RESIDENT_AUTHORIZED,
    // Covered by an active visitor pass
    VISITOR_PASS,
    RESIDENT_REGISTERED,
    UNKNOWN
}