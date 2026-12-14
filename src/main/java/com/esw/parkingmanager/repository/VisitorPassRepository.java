package com.esw.parkingmanager.repository;

import com.esw.parkingmanager.model.VisitorPass;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

// "Active" here = not cancelled AND expiresAt after now. Same rule as VisitorPass.isActiveAt: change both together
public interface VisitorPassRepository extends JpaRepository<VisitorPass, UUID> {

    // Find a pass and make sure it belongs to this apartment
    Optional<VisitorPass> findByIdAndApartmentId(UUID id, UUID apartmentId);

    // For the plate check and the "one pass per plate" rule.
    // A List, not Optional: if two ever existed, the plate check must still answer instead of failing
    @Query("""
            SELECT p FROM VisitorPass p
            WHERE p.property.id = :propertyId
              AND p.plate = :plate
              AND p.cancelledAt IS NULL
              AND p.expiresAt > :now
            """)
    List<VisitorPass> findActiveForPlate(@Param("propertyId") UUID propertyId,
                                         @Param("plate") String plate,
                                         @Param("now") Instant now);

    // For the apartment's limit, its list of passes, and move-out
    @Query("""
            SELECT p FROM VisitorPass p
            WHERE p.apartment.id = :apartmentId
              AND p.cancelledAt IS NULL
              AND p.expiresAt > :now
            ORDER BY p.expiresAt
            """)
  
    // For deleting an apartment: has it ever been used?
    boolean existsByApartmentId(UUID apartmentId);
    
    List<VisitorPass> findActiveForApartment(@Param("apartmentId") UUID apartmentId,
                                             @Param("now") Instant now);
}