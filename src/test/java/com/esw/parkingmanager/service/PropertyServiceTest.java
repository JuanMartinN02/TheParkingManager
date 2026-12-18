package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.Property;
import com.esw.parkingmanager.model.PropertyMap;
import com.esw.parkingmanager.repository.PropertyMapRepository;
import com.esw.parkingmanager.repository.PropertyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PropertyServiceTest {

    private static final UUID PROPERTY_A = UUID.randomUUID();
    private static final Instant NOW = Instant.parse("2026-12-18T18:00:00Z");
    private static final int ONE_MB = 1024 * 1024;
    private static final byte[] PNG_START = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
    private static final byte[] JPEG_START = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};

    @Mock private PropertyRepository propertyRepository;
    @Mock private PropertyMapRepository mapRepository;
    @Mock private AuditLogService auditLog;

    private PropertyService service;

    @BeforeEach
    void setUp() {
        service = new PropertyService(propertyRepository, mapRepository, auditLog,
                Clock.fixed(NOW, ZoneId.of("America/Chicago")));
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

    @Test
    void aPngMapIsSavedAndThePropertyKnowsWhen() {
        when(propertyRepository.findById(PROPERTY_A)).thenReturn(Optional.of(property("Westpark", 24)));
        when(mapRepository.findById(PROPERTY_A)).thenReturn(Optional.empty());
        when(propertyRepository.save(any(Property.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Property saved = service.uploadMap(PROPERTY_A, file(PNG_START, 2 * ONE_MB));

        ArgumentCaptor<PropertyMap> map = ArgumentCaptor.forClass(PropertyMap.class);
        verify(mapRepository).save(map.capture());
        assertThat(map.getValue().getContentType()).isEqualTo("image/png");
        assertThat(saved.getMapUploadedAt()).isEqualTo(NOW);
        verify(auditLog).record(AuditAction.MAP_UPLOADED, PROPERTY_A, "Uploaded a map for Westpark (2.0 MB)");
    }

    @Test
    void aNewMapReplacesTheOldOne() {
        Property property = property("Westpark", 24);
        PropertyMap old = new PropertyMap(property, "image/png", file(PNG_START, ONE_MB));
        when(propertyRepository.findById(PROPERTY_A)).thenReturn(Optional.of(property));
        when(mapRepository.findById(PROPERTY_A)).thenReturn(Optional.of(old));
        when(propertyRepository.save(any(Property.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.uploadMap(PROPERTY_A, file(JPEG_START, ONE_MB));

        assertThat(old.getContentType()).isEqualTo("image/jpeg");
        verify(auditLog).record(AuditAction.MAP_UPLOADED, PROPERTY_A, "Replaced the map of Westpark (1.0 MB)");
    }

    @Test
    void aFileThatIsNotAPngOrJpgIsRefused() {
        when(propertyRepository.findById(PROPERTY_A)).thenReturn(Optional.of(property("Westpark", 24)));
        byte[] pdf = "%PDF-1.7 a map".getBytes(StandardCharsets.US_ASCII);

        assertThatThrownBy(() -> service.uploadMap(PROPERTY_A, pdf))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getReason()).isEqualTo("The map must be a PNG or JPG image");
                });
        verify(mapRepository, never()).save(any());
        verify(auditLog, never()).record(any(), any(), any());
    }

    @Test
    void aMapOverTheLimitIsRefusedWithItsSize() {
        when(propertyRepository.findById(PROPERTY_A)).thenReturn(Optional.of(property("Westpark", 24)));

        assertThatThrownBy(() -> service.uploadMap(PROPERTY_A, file(PNG_START, 6 * ONE_MB)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getReason()).isEqualTo("The map is 6.0 MB. The limit is 5 MB");
                });
        verify(mapRepository, never()).save(any());
    }

    @Test
    void removingTheMapClearsTheDate() {
        Property property = property("Westpark", 24);
        property.setMapUploadedAt(NOW);
        PropertyMap map = new PropertyMap(property, "image/png", file(PNG_START, ONE_MB));
        when(propertyRepository.findById(PROPERTY_A)).thenReturn(Optional.of(property));
        when(mapRepository.findById(PROPERTY_A)).thenReturn(Optional.of(map));

        service.removeMap(PROPERTY_A);

        verify(mapRepository).delete(map);
        assertThat(property.getMapUploadedAt()).isNull();
        verify(auditLog).record(AuditAction.MAP_REMOVED, PROPERTY_A, "Removed the map of Westpark");
    }

    @Test
    void removingAMapThatDoesNotExistIs404() {
        when(propertyRepository.findById(PROPERTY_A)).thenReturn(Optional.of(property("Westpark", 24)));
        when(mapRepository.findById(PROPERTY_A)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.removeMap(PROPERTY_A))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        verify(mapRepository, never()).delete(any());
        verify(auditLog, never()).record(any(), any(), any());
    }

    private Property property(String name, int passHours) {
        Property property = new Property();
        property.setName(name);
        property.setVisitorSpotCapacity(10);
        property.setPermitSpotCapacity(20);
        property.setVisitorPassDurationHours(passHours);
        return property;
    }

    // A fake image: the format's real first bytes, then zeros up to the size
    private byte[] file(byte[] start, int size) {
        byte[] data = new byte[size];
        System.arraycopy(start, 0, data, 0, start.length);
        return data;
    }
}