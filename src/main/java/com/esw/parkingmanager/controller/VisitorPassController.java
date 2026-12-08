package com.esw.parkingmanager.controller;

import com.esw.parkingmanager.dto.VisitorPassRequest;
import com.esw.parkingmanager.dto.VisitorPassResponse;
import com.esw.parkingmanager.model.AppUser;
import com.esw.parkingmanager.security.AccessGuard;
import com.esw.parkingmanager.service.VisitorPassService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static com.esw.parkingmanager.security.RoleGroups.VISITOR_PASS_ISSUERS;

@RestController
@RequestMapping("/properties/{propertyId}/apartments/{apartmentId}/visitor-passes")
public class VisitorPassController {

    private final VisitorPassService visitorPassService;
    private final AccessGuard access;

    public VisitorPassController(VisitorPassService visitorPassService, AccessGuard access) {
        this.visitorPassService = visitorPassService;
        this.access = access;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public VisitorPassResponse create(@PathVariable UUID propertyId, @PathVariable UUID apartmentId,
                                      @Valid @RequestBody VisitorPassRequest request) {
        // The guard also says who's asking: that person is recorded as the pass's creator
        AppUser creator = access.checkApartment(propertyId, apartmentId, VISITOR_PASS_ISSUERS);
        return VisitorPassResponse.from(visitorPassService.create(propertyId, apartmentId, request.toEntity(), creator));
    }

    @GetMapping
    public List<VisitorPassResponse> listActive(@PathVariable UUID propertyId, @PathVariable UUID apartmentId) {
        access.checkApartment(propertyId, apartmentId, VISITOR_PASS_ISSUERS);
        return visitorPassService.listActive(propertyId, apartmentId).stream()
                .map(VisitorPassResponse::from)
                .toList();
    }

    // POST, not DELETE: nothing is deleted, the pass is kept with the moment it was cancelled
    @PostMapping("/{passId}/cancel")
    public VisitorPassResponse cancel(@PathVariable UUID propertyId, @PathVariable UUID apartmentId,
                                      @PathVariable UUID passId) {
        access.checkApartment(propertyId, apartmentId, VISITOR_PASS_ISSUERS);
        return VisitorPassResponse.from(visitorPassService.cancel(propertyId, apartmentId, passId));
    }
}