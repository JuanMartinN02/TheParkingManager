package com.esw.parkingmanager.controller;

import com.esw.parkingmanager.model.AuditActor;
import com.esw.parkingmanager.dto.AuditEntryResponse;
import com.esw.parkingmanager.dto.AuditPageResponse;
import com.esw.parkingmanager.model.AuditCategory;
import com.esw.parkingmanager.model.AuditLog;
import com.esw.parkingmanager.security.AccessGuard;
import com.esw.parkingmanager.service.AuditLogService;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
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

    // Only ESW's own staff read who changed what (Juan, 2026-12-09; residents' changes too, 2026-12-14).
    // Every filter is optional. Dates come as 2026-12-10; an unknown category, actor or a bad date gives 400
    // before reaching the service
    @GetMapping
    public AuditPageResponse list(@RequestParam(required = false) UUID propertyId,
                                  @RequestParam(required = false) AuditCategory category,
                                  @RequestParam(required = false) AuditActor actor,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                  @RequestParam(defaultValue = "0") int page
                                ) {
        access.checkRole(SUPER_ADMIN_ONLY);
        Page<AuditLog> result = auditLogService.list(propertyId, category, actor, from, to, page);
        return new AuditPageResponse(result.map(AuditEntryResponse::from).getContent(), result.hasNext());
    }
}