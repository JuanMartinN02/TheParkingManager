package com.esw.parkingmanager.service;

import com.esw.parkingmanager.dto.ApartmentOverview;
import com.esw.parkingmanager.dto.AuthorizationSummary;
import com.esw.parkingmanager.dto.MoveOutResponse;
import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ApartmentStatus;
import com.esw.parkingmanager.model.AppUser;
import com.esw.parkingmanager.model.Property;
import com.esw.parkingmanager.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.esw.parkingmanager.model.VisitorPass;
import com.esw.parkingmanager.repository.VisitorPassRepository;

import java.time.Instant;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.LinkedHashSet;
import java.util.Set;

@Service
public class ApartmentService {

    private final ApartmentRepository apartmentRepository;
    private final PropertyRepository propertyRepository;
    private final VehicleRepository vehicleRepository;
    private final ParkingAuthorizationRepository authorizationRepository;
    private final AppUserRepository userRepository;
    // The repository, not VisitorPassService: that service already uses this one, and two services
    // that need each other is a circular dependency Spring refuses to start with
    private final VisitorPassRepository visitorPassRepository;
    private final Clock clock;
    // Same cap as bulk spots: big enough for any property, small enough for one request
    private static final int MAX_BULK_APARTMENTS = 1000;

    public ApartmentService(ApartmentRepository apartmentRepository,
                            PropertyRepository propertyRepository,
                            VehicleRepository vehicleRepository,
                            ParkingAuthorizationRepository authorizationRepository,
                            AppUserRepository userRepository, VisitorPassRepository visitorPassRepository,
                            Clock clock) {
        this.apartmentRepository = apartmentRepository;
        this.propertyRepository = propertyRepository;
        this.vehicleRepository = vehicleRepository;
        this.authorizationRepository = authorizationRepository;
        this.userRepository = userRepository;
        this.visitorPassRepository = visitorPassRepository;
        this.clock = clock;
    }

    @Transactional
    public Apartment create(UUID propertyId, Apartment apartment) {
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found"));

        // Two "301"s in one property would make "which apartment owns this car?" ambiguous
        String unitNumber = apartment.getUnitNumber().trim();
        if (apartmentRepository.existsByPropertyIdAndUnitNumber(propertyId, unitNumber)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Unit " + unitNumber + " already exists in this property");
        }

        apartment.setUnitNumber(unitNumber);
        apartment.setProperty(property);
        return apartmentRepository.save(apartment);
    }

    // All or nothing: one bad unit and none are created, so fixing the paste and sending it again is safe
    @Transactional
    public List<Apartment> createBulk(UUID propertyId, List<Apartment> apartments) {
        Property property = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found"));

        if (apartments == null || apartments.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No apartments provided");
        }
        if (apartments.size() > MAX_BULK_APARTMENTS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Too many apartments: " + apartments.size() + " (max " + MAX_BULK_APARTMENTS + ")");
        }

        // The same unit twice in one paste is a copy mistake, and the second would fail anyway
        Set<String> unitNumbers = new LinkedHashSet<>();
        Set<String> repeated = new LinkedHashSet<>();
        for (Apartment apartment : apartments) {
            String unitNumber = apartment.getUnitNumber().trim();
            apartment.setUnitNumber(unitNumber);
            if (!unitNumbers.add(unitNumber)) {
                repeated.add(unitNumber);
            }
        }
        if (!repeated.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Units repeated in the list: " + repeated);
        }

        List<String> existing = apartmentRepository.findExistingUnitNumbers(propertyId, unitNumbers);
        if (!existing.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Units already exist in this property: " + existing);
        }

        for (Apartment apartment : apartments) {
            apartment.setProperty(property);
        }
        return apartmentRepository.saveAll(apartments);
    }

    public List<Apartment> list(UUID propertyId) {
        return apartmentRepository.findByPropertyId(propertyId);
    }

    public Apartment getOne(UUID propertyId, UUID apartmentId) {
        return apartmentRepository.findByIdAndPropertyId(apartmentId, propertyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Apartment not found"));
    }

    @Transactional
    public Apartment update(UUID propertyId, UUID apartmentId, Apartment changes) {
        Apartment apartment = getOne(propertyId, apartmentId);

        String unitNumber = changes.getUnitNumber().trim(); // .trim() removes spaces at the end "301 " -> "301"
        if (apartmentRepository.existsByPropertyIdAndUnitNumberAndIdNot(propertyId, unitNumber, apartmentId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Unit " + unitNumber + " already exists in this property");
        }

        // Rule: the limit can't drop below the cars already registered
        long currentVehicles = vehicleRepository.countByApartmentId(apartmentId);
        if (changes.getMaxVehicles() < currentVehicles) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Apartment has " + currentVehicles + " vehicles. Remove some before lowering the limit to "
                            + changes.getMaxVehicles());
        }

        apartment.setUnitNumber(unitNumber);
        apartment.setMaxVehicles(changes.getMaxVehicles());
        apartment.setMaxVisitorPasses(changes.getMaxVisitorPasses());
        return apartmentRepository.save(apartment);
    }

    @Transactional // All or nothing, a half done move-out could leave a former resident's car authorized
    public MoveOutResponse moveOut(UUID propertyId, UUID apartmentId) {
        Apartment apartment = getOne(propertyId, apartmentId);
        if (apartment.getStatus() != ApartmentStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Apartment is already moved out");
        }

        // Frees the apartment's reserved spots for the next tenant
        long authorizationsRemoved = authorizationRepository.deleteByApartmentId(apartmentId);
        long vehiclesRemoved = vehicleRepository.deleteByApartmentId(apartmentId);

        // Deactivated, not deleted, so their account still exists for history
        List<AppUser> residents = userRepository.findByApartmentIdAndActiveTrue(apartmentId);
        residents.forEach(resident -> resident.setActive(false));
        userRepository.saveAll(residents);

        // Visitors of someone who left aren't covered anymore. Cancelled, not deleted: the record stays
        Instant now = Instant.now(clock);
        List<VisitorPass> passes = visitorPassRepository.findActiveForApartment(apartmentId, now);
        passes.forEach(pass -> pass.setCancelledAt(now));
        visitorPassRepository.saveAll(passes);

        apartment.setStatus(ApartmentStatus.MOVED_OUT);
        apartmentRepository.save(apartment);

        return new MoveOutResponse(apartment.getUnitNumber(), authorizationsRemoved, vehiclesRemoved, residents.size(),
                passes.size());
    }

    @Transactional
    public Apartment moveIn(UUID propertyId, UUID apartmentId) {
        Apartment apartment = getOne(propertyId, apartmentId);
        if (apartment.getStatus() != ApartmentStatus.MOVED_OUT) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Apartment is already active");
        }
        apartment.setStatus(ApartmentStatus.ACTIVE);
        return apartmentRepository.save(apartment);
    }

    // Everything the apartments list needs in 3 queries, however many apartments there are
    @Transactional(readOnly = true)
    public List<ApartmentOverview> overview(UUID propertyId) {
        LocalDate today = LocalDate.now(clock);
        List<Apartment> apartments = apartmentRepository.findByPropertyId(propertyId);

        Map<UUID, Long> carCounts = vehicleRepository.countByApartmentForProperty(propertyId).stream()
                .collect(Collectors.toMap(ApartmentVehicleCount::apartmentId, ApartmentVehicleCount::count));

        Map<UUID, List<AuthorizationSummary>> parking = authorizationRepository.findActiveForProperty(propertyId, today).stream()
                .collect(Collectors.groupingBy(
                        authorization -> authorization.getApartment().getId(),
                        Collectors.mapping(AuthorizationSummary::from, Collectors.toList())));

        // An apartment with no cars or no parking isn't in those maps, so it gets 0 and an empty list
        return apartments.stream()
                .map(apartment -> new ApartmentOverview(
                        apartment.getId(),
                        apartment.getUnitNumber(),
                        apartment.getStatus(),
                        apartment.getMaxVehicles(),
                        apartment.getMaxVisitorPasses(),
                        carCounts.getOrDefault(apartment.getId(), 0L),
                        parking.getOrDefault(apartment.getId(), List.of())))
                .toList();
    }
}