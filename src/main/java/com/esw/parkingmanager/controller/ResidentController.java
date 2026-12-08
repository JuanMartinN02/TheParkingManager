package com.esw.parkingmanager.controller;

import com.esw.parkingmanager.dto.BulkResidentRequest;
import com.esw.parkingmanager.dto.UserResponse;
import com.esw.parkingmanager.security.AccessGuard;
import com.esw.parkingmanager.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static com.esw.parkingmanager.security.RoleGroups.ADMINS;

// Residents of a whole property. Single accounts still go through /users
@RestController
@RequestMapping("/properties/{propertyId}/residents")
public class ResidentController {

    private final UserService userService;
    private final AccessGuard access;

    public ResidentController(UserService userService, AccessGuard access) {
        this.userService = userService;
        this.access = access;
    }

    // Each new resident gets their own credentials email after the commit
    @PostMapping("/bulk")
    @ResponseStatus(HttpStatus.CREATED)
    public List<UserResponse> createBulk(@PathVariable UUID propertyId,
                                         @Valid @RequestBody BulkResidentRequest request) {
        access.checkProperty(propertyId, ADMINS);
        return userService.createResidentsBulk(propertyId, request.residents()).stream()
                .map(UserResponse::from)
                .toList();
    }
}