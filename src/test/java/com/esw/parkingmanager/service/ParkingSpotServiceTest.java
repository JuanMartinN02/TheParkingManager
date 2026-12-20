package com.esw.parkingmanager.service;

import com.esw.parkingmanager.dto.PropertySpotCounts;
import com.esw.parkingmanager.dto.SpotOverview;
import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ParkingAuthorization;
import com.esw.parkingmanager.model.ParkingSpot;
import com.esw.parkingmanager.repository.CountPerProperty;
import com.esw.parkingmanager.repository.ParkingAuthorizationRepository;
import com.esw.parkingmanager.repository.ParkingSpotRepository;
import com.esw.parkingmanager.repository.PropertyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ParkingSpotServiceTest {

    private static final UUID PROPERTY_A = UUID.randomUUID();
    // Dec 3 in Houston
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-03T18:00:00Z"), ZoneId.of("America/Chicago"));
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 3);

    @Mock private ParkingSpotRepository parkingSpotRepository;
    @Mock private PropertyRepository propertyRepository;
    @Mock private ParkingAuthorizationRepository authorizationRepository;

    private ParkingSpotService service;

    @BeforeEach
    void setUp() {
        service = new ParkingSpotService(parkingSpotRepository, propertyRepository, authorizationRepository, CLOCK);
    }

    @Test
    void overviewShowsWhoHoldsEachSpotAndIgnoresPermits() {
        ParkingSpot b1 = spot("B1");
        ParkingSpot b2 = spot("B2");
        Apartment apt301 = new Apartment();
        ReflectionTestUtils.setField(apt301, "id", UUID.randomUUID());
        apt301.setUnitNumber("301");

        ParkingAuthorization reserved = new ParkingAuthorization();
        reserved.setApartment(apt301);
        reserved.setSpot(b1);
        reserved.setValidUntil(TODAY.plusMonths(1));
        // A permit has no spot, it must not break the map or show up on a spot
        ParkingAuthorization permit = new ParkingAuthorization();
        permit.setApartment(apt301);

        when(authorizationRepository.findActiveForProperty(PROPERTY_A, TODAY)).thenReturn(List.of(reserved, permit));
        when(parkingSpotRepository.findByPropertyId(PROPERTY_A)).thenReturn(List.of(b1, b2));

        List<SpotOverview> overview = service.overview(PROPERTY_A);

        assertThat(overview.get(0).unitNumber()).isEqualTo("301");
        assertThat(overview.get(0).validUntil()).isEqualTo(TODAY.plusMonths(1));
        // B2 has no holder: free
        assertThat(overview.get(1).apartmentId()).isNull();
        assertThat(overview.get(1).unitNumber()).isNull();
    }

    @Test
    void countsGiveEveryPropertyItsSpotsAndHowManyAreHeld() {
        UUID propertyB = UUID.randomUUID();
        when(authorizationRepository.countAssignedSpotsPerProperty(TODAY))
                .thenReturn(List.of(new CountPerProperty(PROPERTY_A, 9L)));
        when(parkingSpotRepository.countPerProperty())
                .thenReturn(List.of(new CountPerProperty(PROPERTY_A, 12L), new CountPerProperty(propertyB, 5L)));

        List<PropertySpotCounts> counts = service.countsPerProperty();

        assertThat(counts).containsExactly(
                new PropertySpotCounts(PROPERTY_A, 12, 9),
                // No spot held at B: it has no assigned row, so 0, not missing
                new PropertySpotCounts(propertyB, 5, 0));
    }

    private ParkingSpot spot(String label) {
        ParkingSpot spot = new ParkingSpot();
        ReflectionTestUtils.setField(spot, "id", UUID.randomUUID());
        spot.setLabel(label);
        return spot;
    }
}