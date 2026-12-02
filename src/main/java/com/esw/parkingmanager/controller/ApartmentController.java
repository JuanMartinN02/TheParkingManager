package com.esw.parkingmanager.controller;

import com.esw.parkingmanager.dto.ApartmentOverview;
import com.esw.parkingmanager.dto.ApartmentRequest;
import com.esw.parkingmanager.dto.ApartmentResponse;
import com.esw.parkingmanager.dto.MoveOutResponse;
import com.esw.parkingmanager.security.AccessGuard;
import com.esw.parkingmanager.service.ApartmentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static com.esw.parkingmanager.security.RoleGroups.*;
import com.esw.parkingmanager.dto.UserResponse;
import com.esw.parkingmanager.service.UserService;

@RestController
@RequestMapping("/properties/{propertyId}/apartments")
public class ApartmentController {

    private final ApartmentService apartmentService;
    private final UserService userService;
    private final AccessGuard access;

    public ApartmentController(ApartmentService apartmentService, UserService userService, AccessGuard access) {
        this.apartmentService = apartmentService;
        this.userService = userService;
        this.access = access;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApartmentResponse create(@PathVariable UUID propertyId, @Valid @RequestBody ApartmentRequest request) {
        access.checkProperty(propertyId, ADMINS);
        return ApartmentResponse.from(apartmentService.create(propertyId, request.toEntity()));
    }

    @GetMapping
    public List<ApartmentResponse> list(@PathVariable UUID propertyId) {
        access.checkProperty(propertyId, STAFF);
        return apartmentService.list(propertyId).stream()
                .map(ApartmentResponse::from)
                .toList();
    }

    // Apartment level here, so a resident can open their own apartment but not a neighbor's
    @GetMapping("/{apartmentId}")
    public ApartmentResponse getOne(@PathVariable UUID propertyId, @PathVariable UUID apartmentId) {
        access.checkApartment(propertyId, apartmentId, EVERYONE);
        return ApartmentResponse.from(apartmentService.getOne(propertyId, apartmentId));
    }

    @PutMapping("/{apartmentId}")
    public ApartmentResponse update(@PathVariable UUID propertyId,
                                    @PathVariable UUID apartmentId,
                                    @Valid @RequestBody ApartmentRequest request) {
        access.checkApartment(propertyId, apartmentId, ADMINS);
        return ApartmentResponse.from(apartmentService.update(propertyId, apartmentId, request.toEntity()));
    }

    @PostMapping("/{apartmentId}/move-out")
    public MoveOutResponse moveOut(@PathVariable UUID propertyId, @PathVariable UUID apartmentId) {
        access.checkApartment(propertyId, apartmentId, ADMINS);
        return apartmentService.moveOut(propertyId, apartmentId);
    }

    @PostMapping("/{apartmentId}/move-in")
    public ApartmentResponse moveIn(@PathVariable UUID propertyId, @PathVariable UUID apartmentId) {
        access.checkApartment(propertyId, apartmentId, ADMINS);
        return ApartmentResponse.from(apartmentService.moveIn(propertyId, apartmentId));
    }

    @GetMapping("/overview")
    public List<ApartmentOverview> overview(@PathVariable UUID propertyId) {
        access.checkProperty(propertyId, STAFF);
        return apartmentService.overview(propertyId);
    }

    @GetMapping("/{apartmentId}/residents")
    public List<UserResponse> residents(@PathVariable UUID propertyId, @PathVariable UUID apartmentId) {
        access.checkApartment(propertyId, apartmentId, ADMINS);
        return userService.listResidents(propertyId, apartmentId).stream()
                .map(UserResponse::from)
                .toList();
    }
}