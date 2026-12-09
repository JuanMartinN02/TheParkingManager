package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ApartmentStatus;
import com.esw.parkingmanager.model.AppUser;
import com.esw.parkingmanager.model.VisitorPass;
import com.esw.parkingmanager.repository.VehicleRepository;
import com.esw.parkingmanager.repository.VisitorPassRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class VisitorPassService {

    private final VisitorPassRepository visitorPassRepository;
    private final VehicleRepository vehicleRepository;
    private final ApartmentService apartmentService;
    private final Clock clock;

    public VisitorPassService(VisitorPassRepository visitorPassRepository,
                              VehicleRepository vehicleRepository,
                              ApartmentService apartmentService,
                              Clock clock) {
        this.visitorPassRepository = visitorPassRepository;
        this.vehicleRepository = vehicleRepository;
        this.apartmentService = apartmentService;
        this.clock = clock;
    }

    @Transactional
    public VisitorPass create(UUID propertyId, UUID apartmentId, VisitorPass pass, AppUser creator) {
        // Rule: the apartment belongs to this property and isn't moved out
        Apartment apartment = apartmentService.getOne(propertyId, apartmentId);
        if (apartment.getStatus() != ApartmentStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Unit " + apartment.getUnitNumber() + " is moved out. Move it in first");
        }

        // One "now" for every check and for the pass itself
        Instant now = Instant.now(clock);

        // Rule: no more active passes at once than the apartment allows
        int max = apartment.getMaxVisitorPasses();
        if (max == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Unit " + apartment.getUnitNumber() + " has no visitor passes allowed");
        }
        if (visitorPassRepository.findActiveForApartment(apartmentId, now).size() >= max) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Unit " + apartment.getUnitNumber() + " already has its maximum of " + max
                            + " active visitor pass" + (max == 1 ? "" : "es") + ". Cancel one first");
        }

        // Same normalizer as resident cars and the plate check, or the driver's search wouldn't find it
        String plate = PlateNormalizer.normalize(pass.getPlate());
        if (plate.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plate is required");
        }

        // Rule: a resident's own car can't use visitor passes instead of paying for a permit.
        // The message doesn't name the unit: the person asking may not live there
        if (vehicleRepository.existsByPropertyIdAndPlate(propertyId, plate)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This car is registered to a resident of this property. Visitor passes are for visitors");
        }

        // Rule: one active pass per plate in the property
        if (!visitorPassRepository.findActiveForPlate(propertyId, plate, now).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This plate already has an active visitor pass");
        }

        // Server-controlled fields: never trust the client for these
        pass.setPlate(plate);
        pass.setApartment(apartment);
        pass.setProperty(apartment.getProperty());
        pass.setCreatedBy(creator);
        pass.setCreatedAt(now);
        pass.setCancelledAt(null);
        // Snapshot of the property's hours. Duration = real hours, so a pass across a clock change still lasts 24h
        pass.setExpiresAt(now.plus(Duration.ofHours(apartment.getProperty().getVisitorPassDurationHours())));

        return visitorPassRepository.save(pass);
    }

    // The apartment's passes that cover a car right now, the soonest to end first
    public List<VisitorPass> listActive(UUID propertyId, UUID apartmentId) {
        apartmentService.getOne(propertyId, apartmentId);
        return visitorPassRepository.findActiveForApartment(apartmentId, Instant.now(clock));
    }

    @Transactional
    public VisitorPass cancel(UUID propertyId, UUID apartmentId, UUID passId) {
        apartmentService.getOne(propertyId, apartmentId);
        VisitorPass pass = visitorPassRepository.findByIdAndApartmentId(passId, apartmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visitor pass not found"));

        Instant now = Instant.now(clock);
        // Cancelling an ended pass would rewrite when it really stopped covering the car
        if (!pass.isActiveAt(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This visitor pass already ended");
        }

        pass.setCancelledAt(now);
        return visitorPassRepository.save(pass);
    }
}