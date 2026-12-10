package com.esw.parkingmanager.repository;

import com.esw.parkingmanager.model.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.UUID;

// JpaSpecificationExecutor adds findAll(specification, pageable): one query built from only the filters
// the admin set, instead of one method per combination of filters
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID>, JpaSpecificationExecutor<AuditLog> {
}