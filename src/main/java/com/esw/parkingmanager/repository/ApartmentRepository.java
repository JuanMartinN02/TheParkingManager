package com.esw.parkingmanager.repository;

import com.esw.parkingmanager.model.Apartment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApartmentRepository extends JpaRepository<Apartment, UUID> {
    // SELECT a FROM Apartment a WHERE a.propertyId = :propertyId
    // Only bring the Properties apartment (Multitenancy) property boundary filter
    // to make sure a request for one property only loads apartments belonging to that specific property.
    List<Apartment> findByPropertyId(UUID propertyId);

    // WHERE id = ? AND property_id = ?
    Optional<Apartment> findByIdAndPropertyId(UUID id, UUID propertyId);

    boolean existsByPropertyIdAndUnitNumber(UUID propertyId, String unitNumber);

    // Same check for renames, ignoring the apartment being renamed
    boolean existsByPropertyIdAndUnitNumberAndIdNot(UUID propertyId, String unitNumber, UUID id);

    // For bulk create: which of these units already exist, in one query instead of one per unit
    @Query("SELECT a.unitNumber FROM Apartment a WHERE a.property.id = :propertyId AND a.unitNumber IN :unitNumbers")
    List<String> findExistingUnitNumbers(@Param("propertyId") UUID propertyId,
                                         @Param("unitNumbers") Collection<String> unitNumbers);
}