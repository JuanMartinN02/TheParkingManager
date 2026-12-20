package com.esw.parkingmanager.controller;

import com.esw.parkingmanager.dto.PropertyRequest;
import com.esw.parkingmanager.dto.PropertyResponse;
import com.esw.parkingmanager.dto.PropertySpotCounts;
import com.esw.parkingmanager.model.PropertyMap;
import com.esw.parkingmanager.security.AccessGuard;
import com.esw.parkingmanager.service.ParkingSpotService;
import com.esw.parkingmanager.service.PropertyService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

import static com.esw.parkingmanager.security.RoleGroups.*;

@RestController
@RequestMapping("/properties")
public class PropertyController {

    private final PropertyService propertyService;
    private final ParkingSpotService parkingSpotService;
    private final AccessGuard access;

    public PropertyController(PropertyService propertyService, ParkingSpotService parkingSpotService, AccessGuard access) {
        this.propertyService = propertyService;
        this.parkingSpotService = parkingSpotService;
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

    // "/spot-counts" isn't a UUID, so Spring sends it here and not to /{id}
    @GetMapping("/spot-counts")
    public List<PropertySpotCounts> spotCounts() {
        access.checkRole(SUPER_ADMIN_ONLY);
        return parkingSpotService.countsPerProperty();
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

    @PutMapping(path = "/{id}/map", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public PropertyResponse uploadMap(@PathVariable UUID id, @RequestParam MultipartFile file) throws IOException {
        access.checkProperty(id, SUPER_ADMIN_ONLY);
        return PropertyResponse.from(propertyService.uploadMap(id, file.getBytes()));
    }

    // The image itself. The screens ask for it with ?v=<mapUploadedAt>, so a new map is a new URL and the phone can keep this one
    @GetMapping("/{id}/map")
    public ResponseEntity<byte[]> getMap(@PathVariable UUID id) {
        access.checkProperty(id, EVERYONE);
        PropertyMap map = propertyService.getMap(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(map.getContentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate())
                .body(map.getImage());
    }

    @DeleteMapping("/{id}/map")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMap(@PathVariable UUID id) {
        access.checkProperty(id, SUPER_ADMIN_ONLY);
        propertyService.removeMap(id);
    }
}