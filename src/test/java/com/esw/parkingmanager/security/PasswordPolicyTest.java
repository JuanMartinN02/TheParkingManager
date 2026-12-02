package com.esw.parkingmanager.security;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PasswordPolicyTest {

    @Test
    void eightCharactersIsEnough() {
        assertThatCode(() -> PasswordPolicy.check("12345678")).doesNotThrowAnyException();
    }

    @Test
    void sevenCharactersIsRejected() {
        assertThatThrownBy(() -> PasswordPolicy.check("1234567")).isInstanceOf(ResponseStatusException.class);
    }
}