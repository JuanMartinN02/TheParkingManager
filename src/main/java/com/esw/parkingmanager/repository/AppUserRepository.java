package com.esw.parkingmanager.repository;

import com.esw.parkingmanager.model.AppUser;
import com.esw.parkingmanager.model.CredentialsStatus;
import com.esw.parkingmanager.model.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.Collection;

public interface AppUserRepository extends JpaRepository<AppUser, UUID> {

    // For login
    Optional<AppUser> findByEmail(String email);

    boolean existsByRole(Role role);

    boolean existsByEmail(String email);

    // Staff accounts for the Users screen: everyone but residents, who are managed on their apartment
    List<AppUser> findByRoleNot(Role role);

    // For move-out / move-in
    List<AppUser> findByApartmentIdAndActiveTrue(UUID apartmentId);

    // Only residents have an apartment, so this lists an apartment's residents, deactivated ones included
    List<AppUser> findByApartmentId(UUID apartmentId);

    // For bulk create: which of these emails already have an account, in one query instead of one per row
    @Query("SELECT u.email FROM AppUser u WHERE u.email IN :emails")
    List<String> findExistingEmails(@Param("emails") Collection<String> emails);

    // Only these two columns: saving the whole user could undo a password change made at the same moment
    @Modifying
    @Transactional
    @Query("UPDATE AppUser u SET u.credentialsStatus = :status, u.credentialsSentAt = :sentAt WHERE u.id = :id")
    void setCredentialsStatusAndSentAt(@Param("id") UUID id,
                                       @Param("status") CredentialsStatus status,
                                       @Param("sentAt") Instant sentAt);

    // For deleting an apartment: has it ever been used?
    boolean existsByApartmentId(UUID apartmentId);

    @Modifying
    @Transactional
    @Query("UPDATE AppUser u SET u.credentialsStatus = :status WHERE u.id = :id")
    void setCredentialsStatus(@Param("id") UUID id, @Param("status") CredentialsStatus status);
}