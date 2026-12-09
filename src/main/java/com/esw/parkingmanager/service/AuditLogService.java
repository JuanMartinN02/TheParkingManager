package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.AuditLog;
import com.esw.parkingmanager.repository.AuditLogRepository;
import com.esw.parkingmanager.security.AuthenticatedUser;
import com.esw.parkingmanager.security.RoleGroups;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

@Service
public class AuditLogService {

    public static final int PAGE_SIZE = 50;

    private final AuditLogRepository auditLogRepository;
    private final Clock clock;

    public AuditLogService(AuditLogRepository auditLogRepository, Clock clock) {
        this.auditLogRepository = auditLogRepository;
        this.clock = clock;
    }

    // MANDATORY: only callable inside the change's own transaction, so the record and the change
    // are saved together or not at all. Called outside one, it fails loudly instead of logging alone
    @Transactional(propagation = Propagation.MANDATORY)
    public void record(AuditAction action, UUID propertyId, String summary) {
        AuthenticatedUser actor = signedInUser();

        // Only admins' changes are audited (Juan, 2026-12-09): residents managing their own cars and passes aren't.
        // Nobody signed in (the dev seeder) isn't an admin either
        if (actor == null || !RoleGroups.ADMINS.contains(actor.getRole())) {
            return;
        }

        auditLogRepository.save(new AuditLog(Instant.now(clock), actor.getId(), actor.getUsername(), actor.getRole(),
                propertyId, action, shorten(summary)));
    }

    // Newest first. No property = every property's changes, plus the accounts outside any property
    public Slice<AuditLog> list(UUID propertyId, int page) {
        if (page < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "page can't be negative");
        }
        Pageable pageable = PageRequest.of(page, PAGE_SIZE);
        return propertyId == null
                ? auditLogRepository.findAllByOrderByOccurredAtDesc(pageable)
                : auditLogRepository.findByPropertyIdOrderByOccurredAtDesc(propertyId, pageable);
    }

    // From the session, not the database: AccessGuard already checked this user at the start of the request
    private AuthenticatedUser signedInUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser user) {
            return user;
        }
        return null;
    }

    // A long paste list must not make the change fail on the column size
    private String shorten(String summary) {
        return summary.length() <= AuditLog.MAX_SUMMARY ? summary : summary.substring(0, AuditLog.MAX_SUMMARY - 1) + "…";
    }
}