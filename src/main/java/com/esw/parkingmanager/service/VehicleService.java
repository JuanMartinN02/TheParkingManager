package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ApartmentStatus;
import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.Vehicle;
import com.esw.parkingmanager.repository.VehicleRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class VehicleService {

    private final VehicleRepository vehicleRepository;
    private final ApartmentService apartmentService;
    private final AuditLogService auditLog;

    public VehicleService(VehicleRepository vehicleRepository, ApartmentService apartmentService, AuditLogService auditLog) {
        this.vehicleRepository = vehicleRepository;
        this.apartmentService = apartmentService;
        this.auditLog = auditLog;
    }

    // @Transactional wraps the whole method in one database transaction. Either everything in it commits, or nothing does.
    @Transactional
    public Vehicle create(UUID propertyId, UUID apartmentId, Vehicle vehicle){
        // Rule 1: apartment must belong to this property and be active
        Apartment apartment = apartmentService.getOne(propertyId, apartmentId);
        if (apartment.getStatus() != ApartmentStatus.ACTIVE){
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Apartment is not active");
        }

        // Rule 2: respect the apartment's editable vehicle limit
        long currentVehicles = vehicleRepository.countByApartmentId(apartmentId);
        if (currentVehicles >= apartment.getMaxVehicles()){
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Apartment already has its maximum of " + apartment.getMaxVehicles() + " vehicles. Has " + currentVehicles);
        }

        // Rule 3: normalized plate, unique within the property
        String plate = PlateNormalizer.normalize(vehicle.getPlate());
        if (plate.isEmpty()){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plate is required");
        }
        if (vehicleRepository.existsByPropertyIdAndPlate(propertyId, plate)){
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Plate is already registered in this property");
        }


        // Server-controlled fields: never trust the client for these
        vehicle.setPlate(plate);
        vehicle.setApartment(apartment);
        vehicle.setProperty(apartment.getProperty());

        Vehicle saved = vehicleRepository.save(vehicle);

        // Only kept when an admin does it: residents adding their own cars aren't audited
        auditLog.record(AuditAction.VEHICLE_ADDED, propertyId,
                "Unit " + apartment.getUnitNumber() + ": added car " + describe(saved));

        return saved;
    }

    // List of all vehicles of an apartment
    public List<Vehicle> list(UUID propertyId, UUID apartmentId){
        apartmentService.getOne(propertyId, apartmentId);
        return vehicleRepository.findByApartmentId(apartmentId);
    }

    // Get a vehicle
    public Vehicle getOne(UUID propertyId, UUID apartmentId, UUID vehicleId){
        apartmentService.getOne(propertyId, apartmentId);
        return findVehicle(apartmentId, vehicleId);
    }

    // Rule 4: deleting frees a slot; maxVehicles is NOT touched
    @Transactional
    public void delete(UUID propertyId, UUID apartmentId, UUID vehicleId) {
        Apartment apartment = apartmentService.getOne(propertyId, apartmentId);
        Vehicle vehicle = findVehicle(apartmentId, vehicleId);
        vehicleRepository.delete(vehicle);
        auditLog.record(AuditAction.VEHICLE_REMOVED, propertyId,
                "Unit " + apartment.getUnitNumber() + ": removed car " + describe(vehicle));
    }

    // "KXM2190 (Honda Civic)", model only when it was recorded
    private String describe(Vehicle vehicle) {
        String car = vehicle.getModel() == null ? vehicle.getMake() : vehicle.getMake() + " " + vehicle.getModel();
        return vehicle.getPlate() + " (" + car + ")";
    }

    // Find a vehicle and make sure is in this apartment
    private Vehicle findVehicle(UUID apartmentId, UUID vehicleId){
        return vehicleRepository.findByIdAndApartmentId(vehicleId, apartmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vehicle not found"));
    }
}
