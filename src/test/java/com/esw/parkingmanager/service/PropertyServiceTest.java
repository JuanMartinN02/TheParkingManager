package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.Property;
import com.esw.parkingmanager.repository.PropertyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PropertyServiceTest {

    private static final UUID PROPERTY_A = UUID.randomUUID();

    @Mock private PropertyRepository propertyRepository;
    @Mock private AuditLogService auditLog;

    private PropertyService service;

    @BeforeEach
    void setUp() {
        service = new PropertyService(propertyRepository, auditLog);
    }

    @Test
    void editChangesTheValuesAndRecordsOnlyWhatChanged() {
        when(propertyRepository.findById(PROPERTY_A)).thenReturn(Optional.of(property("Westpark", 24)));
        when(propertyRepository.save(any(Property.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Property saved = service.update(PROPERTY_A, property("Westpark", 12));

        assertThat(saved.getVisitorPassDurationHours()).isEqualTo(12);
        verify(auditLog).record(AuditAction.PROPERTY_UPDATED, PROPERTY_A,
                "Edited the property Westpark: visitor pass hours 24 → 12");
    }

    @Test
    void editOfAnUnknownPropertyIs404AndRecordsNothing() {
        when(propertyRepository.findById(PROPERTY_A)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update(PROPERTY_A, property("Westpark", 12)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        verify(auditLog, never()).record(any(), any(), any());
        verify(propertyRepository, never()).save(any());
    }

    @Test
    void createIsRecordedWithTheNewPropertysId() {
        when(propertyRepository.save(any(Property.class))).thenAnswer(invocation -> {
            Property property = invocation.getArgument(0);
            ReflectionTestUtils.setField(property, "id", PROPERTY_A);
            return property;
        });

        service.create(property("Bayou Lofts", 24));

        verify(auditLog).record(AuditAction.PROPERTY_CREATED, PROPERTY_A, "Created the property Bayou Lofts");
    }

    private Property property(String name, int passHours) {
        Property property = new Property();
        property.setName(name);
        property.setVisitorSpotCapacity(10);
        property.setPermitSpotCapacity(20);
        property.setVisitorPassDurationHours(passHours);
        return property;
    }
}