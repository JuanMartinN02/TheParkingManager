package com.esw.parkingmanager.service;

import com.esw.parkingmanager.dto.BulkResidentRow;
import com.esw.parkingmanager.dto.ChangePasswordRequest;
import com.esw.parkingmanager.dto.CreateUserRequest;
import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ApartmentStatus;
import com.esw.parkingmanager.model.AppUser;
import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.CredentialsStatus;
import com.esw.parkingmanager.model.Role;
import com.esw.parkingmanager.repository.AppUserRepository;
import com.esw.parkingmanager.repository.PropertyRepository;
import com.esw.parkingmanager.security.PasswordPolicy;
import com.esw.parkingmanager.security.TemporaryPassword;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class UserService {

    // Every new account hashes a password (about 0.1 s each), so 300 keeps one request well under a minute
    private static final int MAX_BULK_RESIDENTS = 300;

    private final AppUserRepository userRepository;
    private final PropertyRepository propertyRepository;
    private final ApartmentService apartmentService;
    private final PasswordEncoder passwordEncoder;
    private final ApplicationEventPublisher eventPublisher;
    private final AuditLogService auditLog;

    public UserService(AppUserRepository userRepository,
                       PropertyRepository propertyRepository,
                       ApartmentService apartmentService,
                       PasswordEncoder passwordEncoder,
                       ApplicationEventPublisher eventPublisher,
                       AuditLogService auditLog) {
        this.userRepository = userRepository;
        this.propertyRepository = propertyRepository;
        this.apartmentService = apartmentService;
        this.passwordEncoder = passwordEncoder;
        this.eventPublisher = eventPublisher;
        this.auditLog = auditLog;
    }

    @Transactional
    public AppUser create(AppUser creator, CreateUserRequest request) {
        if (request.role() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Role is required");
        }
        checkCanCreate(creator, request);

        String email = AppUser.normalizeEmail(request.email());
        if (email.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is required");
        }
        String name = request.name() == null ? "" : request.name().trim();
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is required");
        }
        String phone = PhoneNormalizer.normalize(request.phone());
        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        AppUser user = new AppUser();
        user.setEmail(email);
        user.setName(name);
        user.setPhone(phone);
        user.setRole(request.role());

        // Which links an account has depends on its role
        switch (request.role()) {
            case SUPER_ADMIN, TOWING_OPERATOR -> {
                if (request.propertyId() != null || request.apartmentId() != null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            request.role() + " works on all properties, so no propertyId or apartmentId");
                }
            }
            case PROPERTY_ADMIN -> {
                if (request.propertyId() == null || request.apartmentId() != null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "A property admin needs a propertyId and no apartmentId");
                }
                user.setProperty(propertyRepository.findById(request.propertyId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found")));
            }
            case RESIDENT -> {
                if (request.propertyId() == null || request.apartmentId() == null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "A resident needs a propertyId and an apartmentId");
                }
                // getOne also proves the apartment belongs to that property
                Apartment apartment = apartmentService.getOne(request.propertyId(), request.apartmentId());

                // A moved out apartment gets new residents only after move-in
                if (apartment.getStatus() != ApartmentStatus.ACTIVE) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Apartment is not active");
                }

                user.setApartment(apartment);
                // Copied from the apartment, never from the request, same as Vehicle
                user.setProperty(apartment.getProperty());
            }
        }

        AppUser saved = issueCredentials(user);
        auditLog.record(AuditAction.ACCOUNT_CREATED, propertyIdOf(saved), "Created the account " + describe(saved));
        return saved;
    }

    // All or nothing. Every problem in every row comes back at once, so the admin fixes the paste in one go
    @Transactional
    public List<AppUser> createResidentsBulk(UUID propertyId, List<BulkResidentRow> rows) {
        if (!propertyRepository.existsById(propertyId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found");
        }
        if (rows == null || rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No residents provided");
        }
        if (rows.size() > MAX_BULK_RESIDENTS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Too many residents: " + rows.size() + " (max " + MAX_BULK_RESIDENTS + "). Paste them in smaller batches");
        }

        // One query for the property's apartments and one for the emails, however many rows there are
        Map<String, Apartment> apartmentsByUnit = apartmentService.list(propertyId).stream()
                .collect(Collectors.toMap(Apartment::getUnitNumber, Function.identity()));
        List<String> emails = rows.stream().map(row -> AppUser.normalizeEmail(row.email())).toList();
        Set<String> taken = new HashSet<>(userRepository.findExistingEmails(emails));

        Map<String, String> errors = new LinkedHashMap<>();
        Set<String> emailsSoFar = new HashSet<>();
        List<AppUser> residents = new ArrayList<>();

        for (int i = 0; i < rows.size(); i++) {
            BulkResidentRow row = rows.get(i);
            String field = "residents[" + i + "].";
            int errorsBefore = errors.size();

            String unitNumber = row.unitNumber() == null ? "" : row.unitNumber().trim();
            Apartment apartment = apartmentsByUnit.get(unitNumber);
            if (apartment == null) {
                errors.put(field + "unitNumber", "Unit " + unitNumber + " doesn't exist in this property");
            } else if (apartment.getStatus() != ApartmentStatus.ACTIVE) {
                errors.put(field + "unitNumber", "Unit " + unitNumber + " is moved out");
            }

            String name = row.name() == null ? "" : row.name().trim();
            if (name.isEmpty()) {
                errors.put(field + "name", "Name is required");
            }

            String email = emails.get(i);
            if (email.isEmpty()) {
                errors.put(field + "email", "Email is required");
            } else if (taken.contains(email)) {
                errors.put(field + "email", "An account with this email already exists");
            } else if (!emailsSoFar.add(email)) {
                errors.put(field + "email", "This email is already in another row");
            }

            String phone = null;
            try {
                phone = PhoneNormalizer.normalize(row.phone());
            } catch (ResponseStatusException e) {
                errors.put(field + "phone", e.getReason());
            }

            // A row with any problem is never built, but the loop goes on to find the other rows' problems
            if (errors.size() == errorsBefore) {
                residents.add(newResident(email, name, phone, apartment));
            }
        }

        if (!errors.isEmpty()) {
            throw new InvalidRowsException("Some rows have problems. Nothing was created", errors);
        }
        List<AppUser> created = residents.stream().map(this::issueCredentials).toList();
        auditLog.record(AuditAction.RESIDENTS_PASTED, propertyId, "Pasted " + created.size() + " resident account(s): "
                + String.join(", ", created.stream().map(r -> r.getApartment().getUnitNumber() + " " + r.getEmail()).toList()));
        return created;
    }

    public List<AppUser> list(AppUser viewer) {
        return switch (viewer.getRole()) {
            case SUPER_ADMIN -> userRepository.findAll();
            case PROPERTY_ADMIN -> userRepository.findByPropertyId(viewer.getProperty().getId());
            case RESIDENT, TOWING_OPERATOR ->
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can't list users");
        };
    }

    @Transactional
    public AppUser deactivate(AppUser actor, UUID userId) {
        AppUser target = findUser(userId);
        // Blocking this alone means a SUPER_ADMIN always remains: only an active SUPER_ADMIN can deactivate another one
        if (target.getId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You can't deactivate your own account");
        }
        checkCanManage(actor, target);
        target.setActive(false);
        auditLog.record(AuditAction.ACCOUNT_DEACTIVATED, propertyIdOf(target), "Deactivated the account " + describe(target));
        return userRepository.save(target);
    }

    // For residents that move back in
    @Transactional
    public AppUser activate(AppUser actor, UUID userId) {
        AppUser target = findUser(userId);
        checkCanManage(actor, target);
        // A former resident comes back only once their apartment is occupied again
        if (target.getApartment() != null && target.getApartment().getStatus() != ApartmentStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The resident's apartment is moved out. Move it in first");
        }
        target.setActive(true);
        auditLog.record(AuditAction.ACCOUNT_REACTIVATED, propertyIdOf(target), "Reactivated the account " + describe(target));
        return userRepository.save(target);
    }

    // Always a NEW password: only the hash is stored, so the old one can't be sent again
    @Transactional
    public AppUser sendCredentials(AppUser actor, UUID userId) {
        AppUser target = findUser(userId);
        checkCanManage(actor, target);
        if (!target.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Account is deactivated. Reactivate it first");
        }
        AppUser saved = issueCredentials(target);
        auditLog.record(AuditAction.CREDENTIALS_SENT, propertyIdOf(saved),
                "Sent new sign-in details to " + describe(saved) + ". Their old password stopped working");
        return saved;
    }

    @Transactional
    public void changePassword(AppUser user, ChangePasswordRequest request) {
        // Asking for the current password stops someone using a session left open on a shared device
        if (request.currentPassword() == null
                || !passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }
        PasswordPolicy.check(request.newPassword());
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
    }

    private void checkCanCreate(AppUser creator, CreateUserRequest request) {
        boolean allowed = switch (creator.getRole()) {
            case SUPER_ADMIN -> true;
            // A property admin only adds residents, and only to their own property
            case PROPERTY_ADMIN -> request.role() == Role.RESIDENT
                    && creator.getProperty().getId().equals(request.propertyId());
            case RESIDENT, TOWING_OPERATOR -> false;
        };
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can't create this kind of account");
        }
    }

    private void checkCanManage(AppUser actor, AppUser target) {
        boolean allowed = switch (actor.getRole()) {
            case SUPER_ADMIN -> true;
            case PROPERTY_ADMIN -> target.getRole() == Role.RESIDENT
                    && target.getProperty() != null
                    && target.getProperty().getId().equals(actor.getProperty().getId());
            case RESIDENT, TOWING_OPERATOR -> false;
        };
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can't manage this account");
        }
    }

    public List<AppUser> listResidents(UUID propertyId, UUID apartmentId) {
        // gives 404 if the apartment isn't in this property
        apartmentService.getOne(propertyId, apartmentId);

        return userRepository.findByApartmentId(apartmentId);
    }

    private AppUser newResident(String email, String name, String phone, Apartment apartment) {
        AppUser resident = new AppUser();
        resident.setEmail(email);
        resident.setName(name);
        resident.setPhone(phone);
        resident.setRole(Role.RESIDENT);
        resident.setApartment(apartment);
        // Copied from the apartment, never from the request, same as single create
        resident.setProperty(apartment.getProperty());
        return resident;
    }

    private AppUser issueCredentials(AppUser user) {
        String temporaryPassword = TemporaryPassword.generate();
        user.setPasswordHash(passwordEncoder.encode(temporaryPassword));
        // The user picks their own password at first sign-in
        user.setMustChangePassword(true);
        user.setCredentialsStatus(CredentialsStatus.PENDING);
        AppUser saved = userRepository.save(user);

        // The email goes out only after the commit, so a failed email never undoes the account
        eventPublisher.publishEvent(new CredentialsIssuedEvent(
                saved.getId(), saved.getEmail(), saved.getName(), temporaryPassword));
        return saved;
    }

    // "ana@test.com (resident of unit 301)", for the audit log
    private String describe(AppUser user) {
        String who = switch (user.getRole()) {
            case SUPER_ADMIN -> "super admin";
            case PROPERTY_ADMIN -> "property admin";
            case TOWING_OPERATOR -> "tow operator";
            case RESIDENT -> user.getApartment() == null ? "resident" : "resident of unit " + user.getApartment().getUnitNumber();
        };
        return user.getEmail() + " (" + who + ")";
    }

    // Operator and super admin accounts belong to no property
    private UUID propertyIdOf(AppUser user) {
        return user.getProperty() == null ? null : user.getProperty().getId();
    }

    private AppUser findUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}