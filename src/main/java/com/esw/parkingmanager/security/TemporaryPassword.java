package com.esw.parkingmanager.security;

import java.security.SecureRandom;

// The password in the credentials email. Nobody types or sees it except the account owner
public final class TemporaryPassword {

    public static final int LENGTH = 12;

    // No 0/O/o or 1/l/I: people read it from an email and type it on a phone
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

    // SecureRandom, not Random: Random's next values can be worked out from earlier ones
    private static final SecureRandom RANDOM = new SecureRandom();

    private TemporaryPassword() {
    }

    public static String generate() {
        StringBuilder password = new StringBuilder(LENGTH);
        for (int i = 0; i < LENGTH; i++) {
            password.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return password.toString();
    }
}