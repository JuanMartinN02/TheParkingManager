package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.AuditActor;
import com.esw.parkingmanager.model.AuditCategory;
import com.esw.parkingmanager.model.AuditLog;
import com.esw.parkingmanager.repository.AuditLogRepository;
import com.esw.parkingmanager.security.AuthenticatedUser;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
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

        // Admins' and residents' changes are recorded (Juan, 2026-12-14: residents too, to see who removed a car or
        // abuses visitor passes). Operators only read. Nobody signed in = the dev seeder, not recorded
        if (actor == null) {
            return;
        }

        auditLogRepository.save(new AuditLog(Instant.now(clock), actor.getId(), actor.getUsername(), actor.getRole(),
                propertyId, action, shorten(summary)));
    }

    // Newest first. Every filter is optional: none set = the whole log.
    // Days are Houston days, and "to" includes that whole day
    public Page<AuditLog> list(UUID propertyId, AuditCategory category, AuditActor actor,
                               LocalDate from, LocalDate to, int page) {
        if (page < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "page can't be negative");
        }
        if (from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The start day is after the end day");
        }

        ZoneId houston = clock.getZone();
        Instant fromStart = from == null ? null : from.atStartOfDay(houston).toInstant();
        // The start of the NEXT day, so changes at 11:59 PM on the "to" day are included
        Instant toEnd = to == null ? null : to.plusDays(1).atStartOfDay(houston).toInstant();

        // Builds the WHERE part: one condition per filter the admin set
        Specification<AuditLog> filters = (root, query, cb) -> {
            List<Predicate> conditions = new ArrayList<>();
            if (propertyId != null) {
                conditions.add(cb.equal(root.get("propertyId"), propertyId));
            }
            if (category != null) {
                conditions.add(root.get("action").in(AuditAction.inCategory(category)));
            }
            if (actor != null) {
                conditions.add(root.get("actorRole").in(actor.roles()));
            }
            if (fromStart != null) {
                conditions.add(cb.greaterThanOrEqualTo(root.<Instant>get("occurredAt"), fromStart));
            }
            if (toEnd != null) {
                conditions.add(cb.lessThan(root.<Instant>get("occurredAt"), toEnd));
            }
            return cb.and(conditions.toArray(new Predicate[0]));
        };

        Pageable pageable = PageRequest.of(page, PAGE_SIZE, Sort.by(Sort.Direction.DESC, "occurredAt"));
        return auditLogRepository.findAll(filters, pageable);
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