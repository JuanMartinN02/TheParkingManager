//package com.esw.parkingmanager.service;
//
//import com.esw.parkingmanager.dto.ChangePasswordRequest;
//import com.esw.parkingmanager.dto.CreateUserRequest;
//import com.esw.parkingmanager.model.*;
//import com.esw.parkingmanager.repository.AppUserRepository;
//import com.esw.parkingmanager.repository.PropertyRepository;
//import com.esw.parkingmanager.dto.BulkResidentRow;
//import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
//import org.junit.jupiter.api.BeforeEach;
//import org.junit.jupiter.api.Test;
//import org.junit.jupiter.api.extension.ExtendWith;
//import org.mockito.ArgumentCaptor;
//import org.mockito.Mock;
//import org.mockito.junit.jupiter.MockitoExtension;
//import org.springframework.context.ApplicationEventPublisher;
//import org.springframework.http.HttpStatus;
//import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
//import org.springframework.security.crypto.password.PasswordEncoder;
//import org.springframework.test.util.ReflectionTestUtils;
//import org.springframework.web.server.ResponseStatusException;
//
//import java.util.Optional;
//import java.util.UUID;
//import java.util.List;
//import java.util.ArrayList;
//
//import static com.esw.parkingmanager.model.Role.*;
//import static org.assertj.core.api.Assertions.*;
//import static org.mockito.ArgumentMatchers.any;
//import static org.mockito.Mockito.*;
//
//@ExtendWith(MockitoExtension.class)
//class UserServiceTest {
//
//    private static final UUID PROPERTY_A = UUID.randomUUID();
//    private static final UUID PROPERTY_B = UUID.randomUUID();
//    private static final UUID APARTMENT_301 = UUID.randomUUID();
//    private static final String GOOD_PASSWORD = "a-long-temporary-pass";
//
//    @Mock private AppUserRepository userRepository;
//    @Mock private PropertyRepository propertyRepository;
//    @Mock private ApartmentService apartmentService;
//    @Mock private ApplicationEventPublisher eventPublisher;
//
//    // Real BCrypt, not a fake: hashing is part of what's tested. Cost 4 keeps the tests fast
//    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(4);
//
//    private UserService service;
//
//    @BeforeEach
//    void setUp() {
//        service = new UserService(userRepository, propertyRepository, apartmentService, passwordEncoder, eventPublisher);
//    }
//
//    // ---------- Creating users ----------
//
//    @Test
//    void propertyAdminCanCreateResidentInOwnProperty() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        when(userRepository.existsByEmail("new@test.com")).thenReturn(false);
//        when(apartmentService.getOne(PROPERTY_A, APARTMENT_301)).thenReturn(apartment(APARTMENT_301, PROPERTY_A));
//        savesWhatItGets();
//
//        AppUser created = service.create(admin,
//                request("  New@Test.com ", RESIDENT, PROPERTY_A, APARTMENT_301));
//
//        assertThat(created.getEmail()).isEqualTo("new@test.com");
//        assertThat(created.getProperty().getId()).isEqualTo(PROPERTY_A);
//        assertThat(created.getApartment().getId()).isEqualTo(APARTMENT_301);
//        assertThat(created.isMustChangePassword()).isTrue();
//        assertThat(created.getCredentialsStatus()).isEqualTo(CredentialsStatus.PENDING);
//
//        // The email gets the plain password, the database only its hash
//        CredentialsIssuedEvent event = publishedEvent();
//        assertThat(event.email()).isEqualTo("new@test.com");
//        assertThat(created.getPasswordHash()).isNotEqualTo(event.temporaryPassword());
//        assertThat(passwordEncoder.matches(event.temporaryPassword(), created.getPasswordHash())).isTrue();
//    }
//
//    @Test
//    void propertyAdminCannotCreateSuperAdmin() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        assertStatus(() -> service.create(admin,
//                request("x@test.com", SUPER_ADMIN, null, null)), HttpStatus.FORBIDDEN);
//        verify(userRepository, never()).save(any());
//    }
//
//    @Test
//    void propertyAdminCannotCreateResidentInAnotherProperty() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        assertStatus(() -> service.create(admin,
//                request("x@test.com", RESIDENT, PROPERTY_B, APARTMENT_301)), HttpStatus.FORBIDDEN);
//        verify(userRepository, never()).save(any());
//    }
//
//    @Test
//    void residentCannotCreateAnyone() {
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        assertStatus(() -> service.create(resident,
//                request("x@test.com", RESIDENT, PROPERTY_A, APARTMENT_301)), HttpStatus.FORBIDDEN);
//    }
//
//    @Test
//    void operatorCantBeLinkedToAProperty() {
//        AppUser superAdmin = user(SUPER_ADMIN, null);
//        when(userRepository.existsByEmail(any())).thenReturn(false);
//        assertStatus(() -> service.create(superAdmin,
//                request("op@test.com", TOWING_OPERATOR, PROPERTY_A, null)), HttpStatus.BAD_REQUEST);
//        verify(userRepository, never()).save(any());
//    }
//
//    @Test
//    void duplicateEmailIsRejected() {
//        AppUser superAdmin = user(SUPER_ADMIN, null);
//        when(userRepository.existsByEmail("taken@test.com")).thenReturn(true);
//        assertStatus(() -> service.create(superAdmin,
//                request("Taken@test.com", TOWING_OPERATOR, null, null)), HttpStatus.CONFLICT);
//    }
//
//    @Test
//    void createStoresTheNameTrimmedAndThePhoneAsDigits() {
//        AppUser superAdmin = user(SUPER_ADMIN, null);
//        when(userRepository.existsByEmail("op@test.com")).thenReturn(false);
//        savesWhatItGets();
//
//        AppUser created = service.create(superAdmin, new CreateUserRequest("op@test.com", "  Ana Lopez ",
//                "+1 (713) 555-0199", TOWING_OPERATOR, null, null));
//
//        assertThat(created.getName()).isEqualTo("Ana Lopez");
//        assertThat(created.getPhone()).isEqualTo("7135550199");
//    }
//
//    @Test
//    void blankNameIsRejected() {
//        AppUser superAdmin = user(SUPER_ADMIN, null);
//        assertStatus(() -> service.create(superAdmin, new CreateUserRequest("op@test.com", "   ",
//                null, TOWING_OPERATOR, null, null)), HttpStatus.BAD_REQUEST);
//        verify(userRepository, never()).save(any());
//    }
//
//    @Test
//    void phoneWithWrongDigitCountIsRejected() {
//        AppUser superAdmin = user(SUPER_ADMIN, null);
//        assertStatus(() -> service.create(superAdmin, new CreateUserRequest("op@test.com", "Ana Lopez",
//                "555-0199", TOWING_OPERATOR, null, null)), HttpStatus.BAD_REQUEST);
//        verify(userRepository, never()).save(any());
//    }
//
//    // ---------- Deactivating ----------
//
//    @Test
//    void nobodyCanDeactivateThemself() {
//        AppUser superAdmin = user(SUPER_ADMIN, null);
//        when(userRepository.findById(superAdmin.getId())).thenReturn(Optional.of(superAdmin));
//
//        assertStatus(() -> service.deactivate(superAdmin, superAdmin.getId()), HttpStatus.CONFLICT);
//        assertThat(superAdmin.isActive()).isTrue();
//    }
//
//    @Test
//    void propertyAdminCannotDeactivateAnotherPropertyAdmin() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        AppUser otherAdmin = user(PROPERTY_ADMIN, PROPERTY_A);
//        when(userRepository.findById(otherAdmin.getId())).thenReturn(Optional.of(otherAdmin));
//
//        assertStatus(() -> service.deactivate(admin, otherAdmin.getId()), HttpStatus.FORBIDDEN);
//        assertThat(otherAdmin.isActive()).isTrue();
//    }
//
//    @Test
//    void propertyAdminCanDeactivateOwnResident() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        when(userRepository.findById(resident.getId())).thenReturn(Optional.of(resident));
//        savesWhatItGets();
//
//        assertThat(service.deactivate(admin, resident.getId()).isActive()).isFalse();
//    }
//
//    // ---------- Sending credentials ----------
//
//    @Test
//    void sendCredentialsReplacesThePasswordAndEmailsTheNewOne() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        resident.setPasswordHash(passwordEncoder.encode(GOOD_PASSWORD));
//        when(userRepository.findById(resident.getId())).thenReturn(Optional.of(resident));
//        savesWhatItGets();
//
//        service.sendCredentials(admin, resident.getId());
//
//        CredentialsIssuedEvent event = publishedEvent();
//        assertThat(event.userId()).isEqualTo(resident.getId());
//        assertThat(passwordEncoder.matches(event.temporaryPassword(), resident.getPasswordHash())).isTrue();
//        // The password the resident had stops working
//        assertThat(passwordEncoder.matches(GOOD_PASSWORD, resident.getPasswordHash())).isFalse();
//        assertThat(resident.isMustChangePassword()).isTrue();
//        assertThat(resident.getCredentialsStatus()).isEqualTo(CredentialsStatus.PENDING);
//    }
//
//    @Test
//    void deactivatedAccountGetsNoCredentials() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        resident.setActive(false);
//        when(userRepository.findById(resident.getId())).thenReturn(Optional.of(resident));
//
//        assertStatus(() -> service.sendCredentials(admin, resident.getId()), HttpStatus.CONFLICT);
//        verify(eventPublisher, never()).publishEvent(any(Object.class));
//    }
//
//    @Test
//    void propertyAdminCantSendCredentialsToAnotherPropertysResident() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        AppUser resident = user(RESIDENT, PROPERTY_B);
//        when(userRepository.findById(resident.getId())).thenReturn(Optional.of(resident));
//
//        assertStatus(() -> service.sendCredentials(admin, resident.getId()), HttpStatus.FORBIDDEN);
//        verify(eventPublisher, never()).publishEvent(any(Object.class));
//    }
//
//    // ---------- Bulk residents ----------
//
//    @Test
//    void bulkCreatesResidentsAndSendsEachTheirCredentials() {
//        Apartment unit301 = unit("301", ApartmentStatus.ACTIVE);
//        Apartment unit302 = unit("302", ApartmentStatus.ACTIVE);
//        when(propertyRepository.existsById(PROPERTY_A)).thenReturn(true);
//        when(apartmentService.list(PROPERTY_A)).thenReturn(List.of(unit301, unit302));
//        when(userRepository.findExistingEmails(any())).thenReturn(List.of());
//        savesWhatItGets();
//
//        List<AppUser> created = service.createResidentsBulk(PROPERTY_A, List.of(
//                new BulkResidentRow(" 301 ", " Ana Lopez ", "Ana@Test.com", "(713) 555-0141"),
//                new BulkResidentRow("302", "Ben Ortiz", "ben@test.com", null)));
//
//        assertThat(created).hasSize(2);
//        AppUser ana = created.get(0);
//        assertThat(ana.getRole()).isEqualTo(RESIDENT);
//        assertThat(ana.getApartment()).isSameAs(unit301);
//        assertThat(ana.getProperty().getId()).isEqualTo(PROPERTY_A);
//        assertThat(ana.getName()).isEqualTo("Ana Lopez");
//        assertThat(ana.getEmail()).isEqualTo("ana@test.com");
//        assertThat(ana.getPhone()).isEqualTo("7135550141");
//        assertThat(created.get(1).getApartment()).isSameAs(unit302);
//        // One email per new account
//        verify(eventPublisher, times(2)).publishEvent(any(Object.class));
//    }
//
//    @Test
//    void bulkReportsEveryBadRowAndCreatesNobody() {
//        when(propertyRepository.existsById(PROPERTY_A)).thenReturn(true);
//        when(apartmentService.list(PROPERTY_A)).thenReturn(List.of(
//                unit("301", ApartmentStatus.ACTIVE), unit("303", ApartmentStatus.MOVED_OUT)));
//        when(userRepository.findExistingEmails(any())).thenReturn(List.of("taken@test.com"));
//
//        List<BulkResidentRow> rows = List.of(
//                new BulkResidentRow("999", "No Unit", "a@test.com", null),
//                new BulkResidentRow("301", "Taken Email", "Taken@test.com", null),
//                new BulkResidentRow("301", "Bad Phone", "b@test.com", "555-0199"),
//                new BulkResidentRow("301", "Fine Row", "same@test.com", null),
//                new BulkResidentRow("301", "Same Email", " SAME@test.com", null),
//                new BulkResidentRow("303", "Moved Out", "c@test.com", null));
//
//        assertThatThrownBy(() -> service.createResidentsBulk(PROPERTY_A, rows))
//                .isInstanceOfSatisfying(InvalidRowsException.class, e -> assertThat(e.getErrors()).containsOnlyKeys(
//                        "residents[0].unitNumber",
//                        "residents[1].email",
//                        "residents[2].phone",
//                        "residents[4].email",
//                        "residents[5].unitNumber"));
//        // Five bad rows and one good one: still nobody is created or emailed
//        verify(userRepository, never()).save(any());
//        verify(eventPublisher, never()).publishEvent(any(Object.class));
//    }
//
//    @Test
//    void bulkResidentsHaveALimit() {
//        when(propertyRepository.existsById(PROPERTY_A)).thenReturn(true);
//        List<BulkResidentRow> tooMany = new ArrayList<>();
//        for (int i = 0; i < 301; i++) {
//            tooMany.add(new BulkResidentRow("301", "Resident " + i, "r" + i + "@test.com", null));
//        }
//
//        assertStatus(() -> service.createResidentsBulk(PROPERTY_A, tooMany), HttpStatus.BAD_REQUEST);
//        verify(apartmentService, never()).list(any());
//    }
//
//    // ---------- Changing password ----------
//
//    @Test
//    void changePasswordNeedsTheCurrentPassword() {
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        resident.setPasswordHash(passwordEncoder.encode(GOOD_PASSWORD));
//
//        assertStatus(() -> service.changePassword(resident,
//                new ChangePasswordRequest("wrong-password-123", "another-long-password")), HttpStatus.BAD_REQUEST);
//    }
//
//    @Test
//    void changePasswordClearsTheTemporaryFlag() {
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        resident.setPasswordHash(passwordEncoder.encode(GOOD_PASSWORD));
//        resident.setMustChangePassword(true);
//
//        service.changePassword(resident, new ChangePasswordRequest(GOOD_PASSWORD, "brand-new-long-password"));
//
//        assertThat(resident.isMustChangePassword()).isFalse();
//        assertThat(passwordEncoder.matches("brand-new-long-password", resident.getPasswordHash())).isTrue();
//    }
//
//    @Test
//    void residentCantBeCreatedForMovedOutApartment() {
//        AppUser superAdmin = user(SUPER_ADMIN, null);
//        Apartment movedOut = apartment(APARTMENT_301, PROPERTY_A);
//        movedOut.setStatus(ApartmentStatus.MOVED_OUT);
//        when(userRepository.existsByEmail(any())).thenReturn(false);
//        when(apartmentService.getOne(PROPERTY_A, APARTMENT_301)).thenReturn(movedOut);
//
//        assertStatus(() -> service.create(superAdmin,
//                        request("new@test.com", RESIDENT, PROPERTY_A, APARTMENT_301)),
//                HttpStatus.CONFLICT);
//        verify(userRepository, never()).save(any());
//        verify(eventPublisher, never()).publishEvent(any(Object.class));
//    }
//
//    // ---------- Extra ------------
//    @Test
//    void propertyAdminCanReactivateResidentOfOccupiedApartment() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        resident.setApartment(apartment(APARTMENT_301, PROPERTY_A));
//        resident.setActive(false);
//        when(userRepository.findById(resident.getId())).thenReturn(Optional.of(resident));
//        savesWhatItGets();
//
//        assertThat(service.activate(admin, resident.getId()).isActive()).isTrue();
//    }
//
//    @Test
//    void residentOfMovedOutApartmentCantBeReactivated() {
//        AppUser admin = user(PROPERTY_ADMIN, PROPERTY_A);
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        Apartment movedOut = apartment(APARTMENT_301, PROPERTY_A);
//        movedOut.setStatus(ApartmentStatus.MOVED_OUT);
//        resident.setApartment(movedOut);
//        resident.setActive(false);
//        when(userRepository.findById(resident.getId())).thenReturn(Optional.of(resident));
//
//        assertStatus(() -> service.activate(admin, resident.getId()), HttpStatus.CONFLICT);
//        assertThat(resident.isActive()).isFalse();
//    }
//
//    // ---------- Listing an apartment's residents ----------
//
//    @Test
//    void listResidentsReturnsTheApartmentsAccounts() {
//        AppUser resident = user(RESIDENT, PROPERTY_A);
//        when(apartmentService.getOne(PROPERTY_A, APARTMENT_301)).thenReturn(apartment(APARTMENT_301, PROPERTY_A));
//        when(userRepository.findByApartmentId(APARTMENT_301)).thenReturn(List.of(resident));
//
//        assertThat(service.listResidents(PROPERTY_A, APARTMENT_301)).containsExactly(resident);
//    }
//
//    @Test
//    void listResidentsOfApartmentInAnotherPropertyIs404AndLoadsNobody() {
//        // getOne is what proves the apartment belongs to the property in the URL
//        when(apartmentService.getOne(PROPERTY_B, APARTMENT_301))
//                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Apartment not found"));
//
//        assertStatus(() -> service.listResidents(PROPERTY_B, APARTMENT_301), HttpStatus.NOT_FOUND);
//        verify(userRepository, never()).findByApartmentId(any());
//    }
//
//    // ---------- Helpers ----------
//
//    // Tests that don't care about name or phone share these
//    private CreateUserRequest request(String email, Role role, UUID propertyId, UUID apartmentId) {
//        return new CreateUserRequest(email, "Test Person", null, role, propertyId, apartmentId);
//    }
//
//    // The one event the service published
//    private CredentialsIssuedEvent publishedEvent() {
//        ArgumentCaptor<CredentialsIssuedEvent> captor = ArgumentCaptor.forClass(CredentialsIssuedEvent.class);
//        verify(eventPublisher).publishEvent(captor.capture());
//        return captor.getValue();
//    }
//
//    // The fake save hands back the same object it receives, like the real one does
//    private void savesWhatItGets() {
//        when(userRepository.save(any(AppUser.class))).thenAnswer(invocation -> invocation.getArgument(0));
//    }
//
//    private void assertStatus(ThrowingCallable call, HttpStatus status) {
//        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
//                e -> assertThat(e.getStatusCode()).isEqualTo(status));
//    }
//
//    private AppUser user(Role role, UUID propertyId) {
//        AppUser user = new AppUser();
//        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
//        user.setEmail(role.name().toLowerCase() + "@test.com");
//        user.setRole(role);
//        user.setMustChangePassword(false);
//        if (propertyId != null) {
//            user.setProperty(property(propertyId));
//        }
//        return user;
//    }
//
//    // An apartment of PROPERTY_A as the property's apartment list returns it
//    private Apartment unit(String unitNumber, ApartmentStatus status) {
//        Apartment apartment = apartment(UUID.randomUUID(), PROPERTY_A);
//        apartment.setUnitNumber(unitNumber);
//        apartment.setStatus(status);
//        return apartment;
//    }
//
//    private Property property(UUID id) {
//        Property property = new Property();
//        ReflectionTestUtils.setField(property, "id", id);
//        return property;
//    }
//
//    private Apartment apartment(UUID id, UUID propertyId) {
//        Apartment apartment = new Apartment();
//        ReflectionTestUtils.setField(apartment, "id", id);
//        apartment.setProperty(property(propertyId));
//        return apartment;
//    }
//
//}