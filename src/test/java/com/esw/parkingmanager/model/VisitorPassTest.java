package com.esw.parkingmanager.model;

import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class VisitorPassTest {

    // 9:40 PM in Houston (UTC-6 in December)
    private static final Instant EXPIRES = Instant.parse("2026-12-09T03:40:00Z");

    @Test
    void activeUntilTheLastMoment() {
        assertThat(pass(null).isActiveAt(EXPIRES.minusSeconds(1))).isTrue();
    }

    @Test
    void notActiveFromTheExpiryMomentOn() {
        // expiresAt is the first moment NOT covered
        assertThat(pass(null).isActiveAt(EXPIRES)).isFalse();
        assertThat(pass(null).isActiveAt(EXPIRES.plusSeconds(60))).isFalse();
    }

    @Test
    void cancelledIsNotActiveEvenBeforeExpiry() {
        assertThat(pass(EXPIRES.minusSeconds(3600)).isActiveAt(EXPIRES.minusSeconds(60))).isFalse();
    }

    private VisitorPass pass(Instant cancelledAt) {
        VisitorPass pass = new VisitorPass();
        pass.setExpiresAt(EXPIRES);
        pass.setCancelledAt(cancelledAt);
        return pass;
    }
}