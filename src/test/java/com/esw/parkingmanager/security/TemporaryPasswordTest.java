package com.esw.parkingmanager.security;

import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

class TemporaryPasswordTest {

    @Test
    void hasTheRightLengthAndNoLookAlikes() {
        for (int i = 0; i < 1000; i++) {
            String password = TemporaryPassword.generate();
            assertThat(password).hasSize(TemporaryPassword.LENGTH);
            assertThat(password).doesNotContainAnyWhitespaces();
            assertThat(password).matches("[^0Oo1lI]+");
        }
    }

    @Test
    void passesThePasswordPolicy() {
        assertThatCode(() -> PasswordPolicy.check(TemporaryPassword.generate())).doesNotThrowAnyException();
    }

    @Test
    void neverRepeats() {
        Set<String> passwords = new HashSet<>();
        for (int i = 0; i < 1000; i++) {
            passwords.add(TemporaryPassword.generate());
        }
        assertThat(passwords).hasSize(1000);
    }
}