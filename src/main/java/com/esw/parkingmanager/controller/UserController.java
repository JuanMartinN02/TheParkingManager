package com.esw.parkingmanager.controller;

import com.esw.parkingmanager.dto.CreateUserRequest;
import com.esw.parkingmanager.dto.UserResponse;
import com.esw.parkingmanager.security.AccessGuard;
import com.esw.parkingmanager.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static com.esw.parkingmanager.security.RoleGroups.SUPER_ADMIN_ONLY;

@RestController
@RequestMapping("/users")
public class UserController {

    private final UserService userService;
    private final AccessGuard access;

    public UserController(UserService userService, AccessGuard access) {
        this.userService = userService;
        this.access = access;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse create(@Valid @RequestBody CreateUserRequest request) {
        return UserResponse.from(userService.create(access.currentUser(), request));
    }

    @GetMapping
    public List<UserResponse> listStaff() {
        access.checkRole(SUPER_ADMIN_ONLY);
        return userService.listStaff().stream()
                .map(UserResponse::from)
                .toList();
    }

    @PostMapping("/{userId}/deactivate")
    public UserResponse deactivate(@PathVariable UUID userId) {
        return UserResponse.from(userService.deactivate(access.currentUser(), userId));
    }

    // New temporary password + email. Also the way to fix a failed email or a forgotten password
    @PostMapping("/{userId}/send-credentials")
    public UserResponse sendCredentials(@PathVariable UUID userId) {
        return UserResponse.from(userService.sendCredentials(access.currentUser(), userId));
    }

    @PostMapping("/{userId}/activate")
    public UserResponse activate(@PathVariable UUID userId) {
        return UserResponse.from(userService.activate(access.currentUser(), userId));
    }
}