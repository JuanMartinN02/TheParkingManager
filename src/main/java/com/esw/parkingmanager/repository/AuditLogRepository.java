package com.esw.parkingmanager.repository;

import com.esw.parkingmanager.model.AuditLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

    // Slice, not Page: it only says "is there more?", so no extra COUNT query over the whole log
    Slice<AuditLog> findAllByOrderByOccurredAtDesc(Pageable pageable);

    Slice<AuditLog> findByPropertyIdOrderByOccurredAtDesc(UUID propertyId, Pageable pageable);
}