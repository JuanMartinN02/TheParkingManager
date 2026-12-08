package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ApartmentStatus;
import com.esw.parkingmanager.model.AppUser;
import com.esw.parkingmanager.model.Property;
import com.esw.parkingmanager.model.VisitorPass;
import com.esw.parkingmanager.repository.VehicleRepository;
import com.esw.parkingmanager.repository.VisitorPassRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VisitorPassServiceTest {

    private static final ZoneId HOUSTON = ZoneId.of("America/Chicago");
    // Dec 8, 2026, 6:00 PM in Houston
    private static final Instant NOW = Instant.parse("2026-12-09T00:00:00Z");
    private static final UUID PROPERTY_ID = UUID.randomUUID();
    private static final UUID APARTMENT_ID = UUID.randomUUID();

    @Mock private VisitorPassRepository visitorPassRepository;
    @Mock private VehicleRepository vehicleRepository;
    @Mock private ApartmentService apartmentService;

    private VisitorPassService service;

    @BeforeEach
    void setUp() {
        service = new VisitorPassService(visitorPassRepository, vehicleRepository, apartmentService, Clock.fixed(NOW, HOUSTON));
    }

    // ---------- Create ----------

    @Test
    void createNormalizesThePlateAndFixesTheEndTime() {
        Apartment apartment = apartment(ApartmentStatus.ACTIVE, 1, 24);
        AppUser resident = new AppUser();
        noActivePassesAndPlateIsFree(apartment, "ABC123");
        when(visitorPassRepository.save(any())).thenAnswer(call -> call.getArgument(0));

        VisitorPass saved = service.create(PROPERTY_ID, APARTMENT_ID, request("abc-123"), resident);

        assertThat(saved.getPlate()).isEqualTo("ABC123");
        assertThat(saved.getCreatedAt()).isEqualTo(NOW);
        assertThat(saved.getExpiresAt()).isEqualTo(NOW.plus(Duration.ofHours(24)));
        assertThat(saved.getApartment()).isSameAs(apartment);
        assertThat(saved.getProperty()).isSameAs(apartment.getProperty());
        assertThat(saved.getCreatedBy()).isSameAs(resident);
        assertThat(saved.getCancelledAt()).isNull();
    }

    @Test
    void aPassAcrossTheClockChangeLastsRealHours() {
        // March 13, 2027, noon in Houston. Clocks jump forward that night
        Instant noon = LocalDateTime.of(2027, 3, 13, 12, 0).atZone(HOUSTON).toInstant();
        service = new VisitorPassService(visitorPassRepository, vehicleRepository, apartmentService, Clock.fixed(noon, HOUSTON));
        Apartment apartment = apartment(ApartmentStatus.ACTIVE, 1, 24);
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID)).thenReturn(apartment);
        when(visitorPassRepository.findActiveForApartment(APARTMENT_ID, noon)).thenReturn(List.of());
        when(visitorPassRepository.findActiveForPlate(PROPERTY_ID, "ABC123", noon)).thenReturn(List.of());
        when(visitorPassRepository.save(any())).thenAnswer(call -> call.getArgument(0));

        VisitorPass saved = service.create(PROPERTY_ID, APARTMENT_ID, request("ABC123"), new AppUser());

        // 24 real hours later reads 1:00 PM on the wall clock, not noon
        assertThat(saved.getExpiresAt().atZone(HOUSTON).toLocalDateTime()).isEqualTo(LocalDateTime.of(2027, 3, 14, 13, 0));
    }

    @Test
    void movedOutApartmentGetsNoPass() {
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID)).thenReturn(apartment(ApartmentStatus.MOVED_OUT, 1, 24));

        assertStatus(() -> service.create(PROPERTY_ID, APARTMENT_ID, request("ABC123"), new AppUser()), HttpStatus.CONFLICT);
        verify(visitorPassRepository, never()).save(any());
    }

    @Test
    void apartmentAtItsLimitGetsNoMorePasses() {
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID)).thenReturn(apartment(ApartmentStatus.ACTIVE, 1, 24));
        when(visitorPassRepository.findActiveForApartment(APARTMENT_ID, NOW)).thenReturn(List.of(new VisitorPass()));

        assertStatus(() -> service.create(PROPERTY_ID, APARTMENT_ID, request("ABC123"), new AppUser()), HttpStatus.CONFLICT);
        verify(visitorPassRepository, never()).save(any());
    }

    @Test
    void apartmentWithZeroAllowedSaysSo() {
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID)).thenReturn(apartment(ApartmentStatus.ACTIVE, 0, 24));

        assertThatThrownBy(() -> service.create(PROPERTY_ID, APARTMENT_ID, request("ABC123"), new AppUser()))
                .hasMessageContaining("no visitor passes allowed");
        verify(visitorPassRepository, never()).save(any());
    }

    @Test
    void emptyPlateIsRejected() {
        Apartment apartment = apartment(ApartmentStatus.ACTIVE, 1, 24);
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID)).thenReturn(apartment);
        when(visitorPassRepository.findActiveForApartment(APARTMENT_ID, NOW)).thenReturn(List.of());

        assertStatus(() -> service.create(PROPERTY_ID, APARTMENT_ID, request(" - "), new AppUser()), HttpStatus.BAD_REQUEST);
    }

    @Test
    void residentsOwnCarCantGetAVisitorPass() {
        Apartment apartment = apartment(ApartmentStatus.ACTIVE, 1, 24);
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID)).thenReturn(apartment);
        when(visitorPassRepository.findActiveForApartment(APARTMENT_ID, NOW)).thenReturn(List.of());
        when(vehicleRepository.existsByPropertyIdAndPlate(PROPERTY_ID, "LTR8842")).thenReturn(true);

        assertStatus(() -> service.create(PROPERTY_ID, APARTMENT_ID, request("LTR-8842"), new AppUser()), HttpStatus.CONFLICT);
        verify(visitorPassRepository, never()).save(any());
    }

    @Test
    void plateWithAnActivePassCantGetASecondOne() {
        Apartment apartment = apartment(ApartmentStatus.ACTIVE, 2, 24);
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID)).thenReturn(apartment);
        when(visitorPassRepository.findActiveForApartment(APARTMENT_ID, NOW)).thenReturn(List.of());
        when(visitorPassRepository.findActiveForPlate(PROPERTY_ID, "ABC123", NOW)).thenReturn(List.of(new VisitorPass()));

        assertStatus(() -> service.create(PROPERTY_ID, APARTMENT_ID, request("ABC123"), new AppUser()), HttpStatus.CONFLICT);
        verify(visitorPassRepository, never()).save(any());
    }

    @Test
    void apartmentOfAnotherPropertyIs404AndNothingIsSaved() {
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Apartment not found"));

        assertStatus(() -> service.create(PROPERTY_ID, APARTMENT_ID, request("ABC123"), new AppUser()), HttpStatus.NOT_FOUND);
        verifyNoInteractions(visitorPassRepository);
    }

    // ---------- Cancel ----------

    @Test
    void cancelStopsThePassNow() {
        VisitorPass pass = passEnding(NOW.plus(Duration.ofHours(3)));
        when(visitorPassRepository.findByIdAndApartmentId(pass.getId(), APARTMENT_ID)).thenReturn(Optional.of(pass));
        when(visitorPassRepository.save(pass)).thenReturn(pass);

        service.cancel(PROPERTY_ID, APARTMENT_ID, pass.getId());

        assertThat(pass.getCancelledAt()).isEqualTo(NOW);
        assertThat(pass.isActiveAt(NOW)).isFalse();
    }

    @Test
    void anEndedPassCantBeCancelled() {
        VisitorPass pass = passEnding(NOW.minusSeconds(60));
        when(visitorPassRepository.findByIdAndApartmentId(pass.getId(), APARTMENT_ID)).thenReturn(Optional.of(pass));

        assertStatus(() -> service.cancel(PROPERTY_ID, APARTMENT_ID, pass.getId()), HttpStatus.CONFLICT);
        // The record keeps when it really ended
        assertThat(pass.getCancelledAt()).isNull();
        verify(visitorPassRepository, never()).save(any());
    }

    @Test
    void passOfAnotherApartmentIs404() {
        UUID passId = UUID.randomUUID();
        when(visitorPassRepository.findByIdAndApartmentId(passId, APARTMENT_ID)).thenReturn(Optional.empty());

        assertStatus(() -> service.cancel(PROPERTY_ID, APARTMENT_ID, passId), HttpStatus.NOT_FOUND);
    }

    // ---------- Helpers ----------

    private void noActivePassesAndPlateIsFree(Apartment apartment, String plate) {
        when(apartmentService.getOne(PROPERTY_ID, APARTMENT_ID)).thenReturn(apartment);
        when(visitorPassRepository.findActiveForApartment(APARTMENT_ID, NOW)).thenReturn(List.of());
        when(vehicleRepository.existsByPropertyIdAndPlate(PROPERTY_ID, plate)).thenReturn(false);
        when(visitorPassRepository.findActiveForPlate(PROPERTY_ID, plate, NOW)).thenReturn(List.of());
    }

    private Apartment apartment(ApartmentStatus status, int maxVisitorPasses, int passHours) {
        Property property = new Property();
        property.setVisitorPassDurationHours(passHours);
        Apartment apartment = new Apartment();
        apartment.setUnitNumber("302");
        apartment.setProperty(property);
        apartment.setStatus(status);
        apartment.setMaxVisitorPasses(maxVisitorPasses);
        return apartment;
    }

    private VisitorPass request(String plate) {
        VisitorPass pass = new VisitorPass();
        pass.setPlate(plate);
        return pass;
    }

    private VisitorPass passEnding(Instant expiresAt) {
        VisitorPass pass = new VisitorPass();
        ReflectionTestUtils.setField(pass, "id", UUID.randomUUID());
        pass.setExpiresAt(expiresAt);
        return pass;
    }

    private void assertStatus(Runnable call, HttpStatus status) {
        assertThatThrownBy(call::run)
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode()).isEqualTo(status));
    }
}