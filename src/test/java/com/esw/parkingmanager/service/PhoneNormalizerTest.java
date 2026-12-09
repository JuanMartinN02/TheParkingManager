package com.esw.parkingmanager.service;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PhoneNormalizerTest {

    @Test
    void everyCommonFormatBecomesTenDigits() {
        assertThat(PhoneNormalizer.normalize("(713) 555-0199")).isEqualTo("7135550199");
        assertThat(PhoneNormalizer.normalize("713-555-0199")).isEqualTo("7135550199");
        assertThat(PhoneNormalizer.normalize("713.555.0199")).isEqualTo("7135550199");
        assertThat(PhoneNormalizer.normalize("7135550199")).isEqualTo("7135550199");
    }

    @Test
    void usCountryCodeIsDropped() {
        assertThat(PhoneNormalizer.normalize("+1 713 555 0199")).isEqualTo("7135550199");
        assertThat(PhoneNormalizer.normalize("17135550199")).isEqualTo("7135550199");
    }

    @Test
    void emptyMeansNoPhone() {
        assertThat(PhoneNormalizer.normalize(null)).isNull();
        assertThat(PhoneNormalizer.normalize("   ")).isNull();
    }

    @Test
    void wrongDigitCountIsRejected() {
        assertRejected("555-0199");
        assertRejected("713-555-01999");
        // 11 digits that don't start with the US code
        assertRejected("27135550199");
    }

    private void assertRejected(String phone) {
        assertThatThrownBy(() -> PhoneNormalizer.normalize(phone))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}