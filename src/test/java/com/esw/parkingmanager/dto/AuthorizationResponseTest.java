package com.esw.parkingmanager.dto;

import com.esw.parkingmanager.model.Apartment;
import com.esw.parkingmanager.model.ParkingAuthorization;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class AuthorizationResponseTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 2);

    @Test
    void expiredAuthorizationIsSentAsInactiveWithItsDate() {
        AuthorizationResponse response = AuthorizationResponse.from(authorization(TODAY.minusDays(1)), TODAY);

        assertThat(response.active()).isFalse();
        // The date stays, so the screen can say "Expired Dec 1"
        assertThat(response.validUntil()).isEqualTo(TODAY.minusDays(1));
    }

    @Test
    void lastDayAndNoExpiryAreActive() {
        assertThat(AuthorizationResponse.from(authorization(TODAY), TODAY).active()).isTrue();
        assertThat(AuthorizationResponse.from(authorization(null), TODAY).active()).isTrue();
    }

    private ParkingAuthorization authorization(LocalDate validUntil) {
        Apartment apartment = new Apartment();
        ReflectionTestUtils.setField(apartment, "id", UUID.randomUUID());
        ParkingAuthorization authorization = new ParkingAuthorization();
        authorization.setApartment(apartment);
        authorization.setValidUntil(validUntil);
        return authorization;
    }
}