package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.*;
import com.esw.parkingmanager.repository.AuditLogRepository;
import com.esw.parkingmanager.security.AuthenticatedUser;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuditLogServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-09T18:00:00Z");
    private static final UUID PROPERTY_A = UUID.randomUUID();

    @Mock private AuditLogRepository auditLogRepository;

    private AuditLogService service;

    @BeforeEach
    void setUp() {
        service = new AuditLogService(auditLogRepository, Clock.fixed(NOW, ZoneId.of("America/Chicago")));
    }

    // The signed-in user lives in a static holder: clear it, or it leaks into the next test
    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void adminChangeIsRecordedWithWhoAndWhen() {
        AppUser admin = signIn(Role.PROPERTY_ADMIN, "admin@test.com");

        service.record(AuditAction.APARTMENT_MOVED_OUT, PROPERTY_A, "Moved out unit 304");

        AuditLog saved = savedRecord();
        assertThat(saved.getOccurredAt()).isEqualTo(NOW);
        assertThat(saved.getActorId()).isEqualTo(admin.getId());
        assertThat(saved.getActorEmail()).isEqualTo("admin@test.com");
        assertThat(saved.getActorRole()).isEqualTo(Role.PROPERTY_ADMIN);
        assertThat(saved.getPropertyId()).isEqualTo(PROPERTY_A);
        assertThat(saved.getAction()).isEqualTo(AuditAction.APARTMENT_MOVED_OUT);
        assertThat(saved.getSummary()).isEqualTo("Moved out unit 304");
    }

    @Test
    void superAdminChangeIsRecordedToo() {
        signIn(Role.SUPER_ADMIN, "esw@test.com");

        service.record(AuditAction.SPOTS_PASTED, PROPERTY_A, "Pasted 10 spots");

        assertThat(savedRecord().getActorRole()).isEqualTo(Role.SUPER_ADMIN);
    }

    @Test
    void residentChangeIsNotRecorded() {
        signIn(Role.RESIDENT, "resident@test.com");

        service.record(AuditAction.VEHICLE_ADDED, PROPERTY_A, "Unit 301: added ABC123");

        verify(auditLogRepository, never()).save(any());
    }

    @Test
    void nobodySignedInIsNotRecorded() {
        service.record(AuditAction.APARTMENT_CREATED, PROPERTY_A, "Created unit 301");

        verify(auditLogRepository, never()).save(any());
    }

    @Test
    void longSummaryIsCutToFit() {
        signIn(Role.SUPER_ADMIN, "esw@test.com");

        service.record(AuditAction.APARTMENTS_PASTED, PROPERTY_A, "x".repeat(800));

        String summary = savedRecord().getSummary();
        assertThat(summary).hasSize(AuditLog.MAX_SUMMARY).endsWith("…");
    }

    private AppUser signIn(Role role, String email) {
        AppUser user = new AppUser();
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        user.setEmail(email);
        user.setRole(role);
        AuthenticatedUser principal = new AuthenticatedUser(user);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
        return user;
    }

    private AuditLog savedRecord() {
        ArgumentCaptor<AuditLog> captor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(captor.capture());
        return captor.getValue();
    }
}