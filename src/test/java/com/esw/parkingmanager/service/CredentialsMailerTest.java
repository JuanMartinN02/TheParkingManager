package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.CredentialsStatus;
import com.esw.parkingmanager.repository.AppUserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CredentialsMailerTest {

    private static final UUID USER_ID = UUID.randomUUID();
    private static final Instant NOW = Instant.parse("2026-12-08T18:00:00Z");
    private static final String BASE_URL = "https://app.example.test";

    @Mock private JavaMailSender mailSender;
    @Mock private AppUserRepository userRepository;

    private CredentialsMailer mailer;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(NOW, ZoneId.of("America/Chicago"));
        mailer = new CredentialsMailer(mailSender, userRepository, clock, "no-reply@example.test", BASE_URL);
    }

    @Test
    void sendsTheDetailsAndMarksThemSent() {
        mailer.onCredentialsIssued(new CredentialsIssuedEvent(USER_ID, "ana@test.com", "Ana Lopez", "Xk7pQ2mZr9Tw"));

        SimpleMailMessage message = sentMessage();
        assertThat(message.getTo()).containsExactly("ana@test.com");
        assertThat(message.getFrom()).isEqualTo("no-reply@example.test");
        assertThat(message.getText())
                .startsWith("Hi Ana Lopez,")
                .contains("Sign in at: " + BASE_URL)
                .contains("Email: ana@test.com")
                .contains("Temporary password: Xk7pQ2mZr9Tw");

        verify(userRepository).setCredentialsStatusAndSentAt(USER_ID, CredentialsStatus.SENT, NOW);
        verify(userRepository, never()).setCredentialsStatus(any(), any());
    }

    @Test
    void failedSendIsMarkedFailedAndDoesNotThrow() {
        doThrow(new MailSendException("Connection refused")).when(mailSender).send(any(SimpleMailMessage.class));

        // A background thread has nobody to catch an exception, so the mailer must handle it itself
        assertThatCode(() -> mailer.onCredentialsIssued(
                new CredentialsIssuedEvent(USER_ID, "ana@test.com", "Ana Lopez", "Xk7pQ2mZr9Tw")))
                .doesNotThrowAnyException();

        verify(userRepository).setCredentialsStatus(USER_ID, CredentialsStatus.FAILED);
        verify(userRepository, never()).setCredentialsStatusAndSentAt(any(), any(), any());
    }

    @Test
    void accountWithoutANameGetsAPlainGreeting() {
        mailer.onCredentialsIssued(new CredentialsIssuedEvent(USER_ID, "old@test.com", null, "Xk7pQ2mZr9Tw"));

        assertThat(sentMessage().getText()).startsWith("Hi,");
    }

    private SimpleMailMessage sentMessage() {
        ArgumentCaptor<SimpleMailMessage> captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(captor.capture());
        return captor.getValue();
    }
}