package com.esw.parkingmanager.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

// Turns @Async on. Without it Spring ignores the annotation and every request waits for the mail server
@Configuration
@EnableAsync
public class AsyncConfig {
}