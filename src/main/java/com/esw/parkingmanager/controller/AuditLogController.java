package com.esw.parkingmanager.controller;

import com.esw.parkingmanager.dto.AuditEntryResponse;
import com.esw.parkingmanager.dto.AuditPageResponse;
import com.esw.parkingmanager.model.AuditLog;
import com.esw.parkingmanager.security.AccessGuard;
import com.esw.parkingmanager.service.AuditLogService;
import org.springframework.data.domain.Slice;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

import static com.esw.parkingmanager.security.RoleGroups.SUPER_ADMIN_ONLY;

// Read-only on purpose: records are never edited or deleted through the API
@RestController
@RequestMapping("/audit-log")
public class AuditLogController {

    private final AuditLogService auditLogService;
    private final AccessGuard access;

    public AuditLogController(AuditLogService auditLogService, AccessGuard access) {
        this.auditLogService = auditLogService;
        this.access = access;
    }

    // Only ESW's own staff read who changed what (Juan, 2026-12-09)
    @GetMapping
    public AuditPageResponse list(@RequestParam(required = false) UUID propertyId,
                                  @RequestParam(defaultValue = "0") int page) {
        access.checkRole(SUPER_ADMIN_ONLY);
        Slice<AuditLog> slice = auditLogService.list(propertyId, page);
        return new AuditPageResponse(slice.map(AuditEntryResponse::from).getContent(), slice.hasNext());
    }
}