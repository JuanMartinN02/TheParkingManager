package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.CredentialsStatus;
import com.esw.parkingmanager.repository.AppUserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Clock;
import java.time.Instant;

@Component
public class CredentialsMailer {

    private static final Logger log = LoggerFactory.getLogger(CredentialsMailer.class);

    private final JavaMailSender mailSender;
    private final AppUserRepository userRepository;
    private final Clock clock;
    private final String from;
    private final String baseUrl;

    public CredentialsMailer(JavaMailSender mailSender,
                             AppUserRepository userRepository,
                             Clock clock,
                             @Value("${app.mail.from}") String from,
                             @Value("${app.base-url}") String baseUrl) {
        this.mailSender = mailSender;
        this.userRepository = userRepository;
        this.clock = clock;
        this.from = from;
        this.baseUrl = baseUrl;
    }

    // AFTER_COMMIT: only accounts that were really saved get an email.
    // @Async: runs on a background thread, so the admin's request never waits for the mail server
    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCredentialsIssued(CredentialsIssuedEvent event) {
        try {
            mailSender.send(buildMessage(event));
            userRepository.setCredentialsStatusAndSentAt(event.userId(), CredentialsStatus.SENT, Instant.now(clock));
        } catch (MailException e) {
            // Who it was for and why, never the message itself: it holds the password
            log.warn("Credentials email for user {} failed: {}", event.userId(), e.getMessage());
            userRepository.setCredentialsStatus(event.userId(), CredentialsStatus.FAILED);
        }
    }

    private SimpleMailMessage buildMessage(CredentialsIssuedEvent event) {
        String greeting = event.name() == null ? "Hi," : "Hi " + event.name() + ",";

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(event.email());
        message.setSubject("Your Parking Manager sign-in details");
        message.setText("""
                %s

                Here are your sign-in details for The Parking Manager.

                Sign in at: %s
                Email: %s
                Temporary password: %s

                You'll choose your own password the first time you sign in.
                If you didn't expect this email, contact your property's office.
                """.formatted(greeting, baseUrl, event.email(), event.temporaryPassword()));
        return message;
    }
}