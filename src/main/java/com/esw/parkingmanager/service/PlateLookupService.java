package com.esw.parkingmanager.service;

import com.esw.parkingmanager.dto.AuthorizationSummary;
import com.esw.parkingmanager.dto.PlateLookupResponse;
import com.esw.parkingmanager.dto.SpotLookupResponse;
import com.esw.parkingmanager.dto.VehicleSummary;
import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ParkingAuthorization;
import com.esw.parkingmanager.model.ParkingSpot;
import com.esw.parkingmanager.model.PlateStatus;
import com.esw.parkingmanager.model.Vehicle;
import com.esw.parkingmanager.repository.ParkingAuthorizationRepository;
import com.esw.parkingmanager.repository.ParkingSpotRepository;
import com.esw.parkingmanager.repository.PropertyRepository;
import com.esw.parkingmanager.repository.VehicleRepository;
import com.esw.parkingmanager.dto.VisitorPassSummary;
import com.esw.parkingmanager.model.VisitorPass;
import com.esw.parkingmanager.repository.VisitorPassRepository;
import java.time.Instant;
import java.util.Comparator;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class PlateLookupService {

    private final VehicleRepository vehicleRepository;
    private final ParkingSpotRepository parkingSpotRepository;
    private final ParkingAuthorizationRepository authorizationRepository;
    private final PropertyRepository propertyRepository;
    private final Clock clock;
    private final VisitorPassRepository visitorPassRepository;

    public PlateLookupService(VehicleRepository vehicleRepository,
                              ParkingSpotRepository parkingSpotRepository,
                              ParkingAuthorizationRepository authorizationRepository,
                              PropertyRepository propertyRepository,
                              VisitorPassRepository visitorPassRepository,
                              Clock clock) {
        this.vehicleRepository = vehicleRepository;
        this.parkingSpotRepository = parkingSpotRepository;
        this.authorizationRepository = authorizationRepository;
        this.propertyRepository = propertyRepository;
        this.visitorPassRepository = visitorPassRepository;
        this.clock = clock;
    }

    // Read only. a lookup never writes anything
    @Transactional(readOnly = true)
    public PlateLookupResponse lookupPlate(UUID propertyId, String rawPlate) {
        checkPropertyExists(propertyId);

        // One "now" for the whole check, in Houston time. The date (for parking) and the exact moment
        // (for visitor passes) both come from it, so the two checks can't disagree about when "now" is
        OffsetDateTime checkedAt = OffsetDateTime.now(clock);
        LocalDate today = checkedAt.toLocalDate();
        Instant now = checkedAt.toInstant();

        // Same normalizer as on save, otherwise a registered car could come back UNKNOWN
        String plate = PlateNormalizer.normalize(rawPlate);
        if (plate.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plate is required");
        }

        // The order below IS the rule: if anything covers the car, the answer must say so.
        // A false "not covered" is the costly mistake (a wrongful tow)
        Vehicle vehicle = vehicleRepository.findByPropertyIdAndPlate(propertyId, plate).orElse(null);

        // 1. A resident car with active parking. Permits AND reserved spots both count here
        if (vehicle != null) {
            List<AuthorizationSummary> authorizations = authorizationRepository
                    .findActiveForApartment(vehicle.getApartment().getId(), today)
                    .stream()
                    .map(AuthorizationSummary::from)
                    .toList();
            if (!authorizations.isEmpty()) {
                return new PlateLookupResponse(PlateStatus.RESIDENT_AUTHORIZED, plate, vehicle.getApartment().getUnitNumber(),
                        VehicleSummary.from(vehicle), authorizations, null, checkedAt);
            }
        }

        // 2. An active visitor pass. Checked BEFORE "registered": a pass covers even a resident car whose parking ran out
        Optional<VisitorPass> pass = visitorPassRepository.findActiveForPlate(propertyId, plate, now).stream()
                // There should be one at most. If a race made two, the later end is the real coverage
                .max(Comparator.comparing(VisitorPass::getExpiresAt));
        if (pass.isPresent()) {
            return new PlateLookupResponse(PlateStatus.VISITOR_PASS, plate, pass.get().getApartment().getUnitNumber(),
                    null, List.of(), VisitorPassSummary.from(pass.get()), checkedAt);
        }

        // 3. A known car with nothing active: the dangerous case
        if (vehicle != null) {
            return new PlateLookupResponse(PlateStatus.RESIDENT_REGISTERED, plate, vehicle.getApartment().getUnitNumber(),
                    VehicleSummary.from(vehicle), List.of(), null, checkedAt);
        }

        // 4. Not registered in this property is a valid answer, not an error
        return new PlateLookupResponse(PlateStatus.UNKNOWN, plate, null, null, List.of(), null, checkedAt);
    }

    @Transactional(readOnly = true)
    public SpotLookupResponse lookupSpot(UUID propertyId, String rawLabel) {
        checkPropertyExists(propertyId);

        OffsetDateTime checkedAt = OffsetDateTime.now(clock);
        LocalDate today = checkedAt.toLocalDate();

        String label = SpotLabelNormalizer.normalize(rawLabel);
        if (label.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Label is required");
        }

        // An unknown spot could be a typo in the search
        ParkingSpot spot = parkingSpotRepository.findByPropertyIdAndLabel(propertyId, label)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Spot not found"));

        List<ParkingAuthorization> active = authorizationRepository.findActiveForSpot(spot.getId(), today);
        if (active.isEmpty()) {
            return new SpotLookupResponse(spot.getLabel(), false, null, null, List.of(), checkedAt);
        }

        // Rule 1 allows only one active, take the first in case a race ever created two
        ParkingAuthorization authorization = active.get(0);
        Apartment apartment = authorization.getApartment();

        // Authorization belongs to the apartment, so any of its cars can use the spot
        List<VehicleSummary> vehicles = vehicleRepository.findByApartmentId(apartment.getId())
                .stream()
                .map(VehicleSummary::from)
                .toList();

        return new SpotLookupResponse(spot.getLabel(), true, apartment.getUnitNumber(),
                authorization.getValidUntil(), vehicles, checkedAt);
    }

    // A wrong property id would return UNKNOWN for every plate, so fail loudly instead
    private void checkPropertyExists(UUID propertyId) {
        if (!propertyRepository.existsById(propertyId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found");
        }
    }
}