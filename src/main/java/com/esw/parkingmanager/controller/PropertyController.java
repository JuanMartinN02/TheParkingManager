package com.esw.parkingmanager.controller;

import com.esw.parkingmanager.dto.PropertyRequest;
import com.esw.parkingmanager.dto.PropertyResponse;
import com.esw.parkingmanager.security.AccessGuard;
import com.esw.parkingmanager.service.PropertyService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static com.esw.parkingmanager.security.RoleGroups.*;

@RestController
@RequestMapping("/properties")
public class PropertyController {

    private final PropertyService propertyService;
    private final AccessGuard access;

    public PropertyController(PropertyService propertyService, AccessGuard access) {
        this.propertyService = propertyService;
        this.access = access;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PropertyResponse create(@Valid @RequestBody PropertyRequest request) {
        access.checkRole(SUPER_ADMIN_ONLY);
        return PropertyResponse.from(propertyService.create(request.toEntity()));
    }

    @GetMapping
    public List<PropertyResponse> list() {
        access.checkRole(SUPER_ADMIN_AND_OPERATOR);
        return propertyService.list().stream()
                .map(PropertyResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    public PropertyResponse getOne(@PathVariable UUID id) {
        access.checkProperty(id, EVERYONE);
        return PropertyResponse.from(propertyService.getOne(id));
    }

    @PutMapping("/{id}")
    public PropertyResponse update(@PathVariable UUID id, @Valid @RequestBody PropertyRequest request) {
        access.checkProperty(id, ADMINS);
        return PropertyResponse.from(propertyService.update(id, request.toEntity()));
    }
}