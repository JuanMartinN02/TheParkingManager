package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.Property;
import com.esw.parkingmanager.model.PropertyMap;
import com.esw.parkingmanager.repository.PropertyMapRepository;
import com.esw.parkingmanager.repository.PropertyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;

@Service
public class PropertyService {

    public static final int MAX_MAP_BYTES = 5 * 1024 * 1024;

    // Every PNG file starts with these 8 bytes, every JPEG with these 3
    private static final byte[] PNG_START = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
    private static final byte[] JPEG_START = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};

    private final PropertyRepository propertyRepository;
    private final PropertyMapRepository mapRepository;
    private final AuditLogService auditLog;
    private final Clock clock;

    public PropertyService(PropertyRepository propertyRepository, PropertyMapRepository mapRepository,
                           AuditLogService auditLog, Clock clock) {
        this.propertyRepository = propertyRepository;
        this.mapRepository = mapRepository;
        this.auditLog = auditLog;
        this.clock = clock;
    }

    @Transactional
    public Property create(Property property) {
        Property saved = propertyRepository.save(property);
        auditLog.record(AuditAction.PROPERTY_CREATED, saved.getId(), "Created the property " + saved.getName());
        return saved;
    }

    public List<Property> list() {
        return propertyRepository.findAll();
    }

    public Property getOne(UUID propertyId) {
        return propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found"));
    }

    @Transactional
    public Property update(UUID propertyId, Property changes) {
        Property property = getOne(propertyId);

        // Written before the values change, same as apartment edits
        List<String> edits = new ArrayList<>();
        addEdit(edits, "name", property.getName(), changes.getName());
        addEdit(edits, "visitor spots", property.getVisitorSpotCapacity(), changes.getVisitorSpotCapacity());
        addEdit(edits, "permit spots", property.getPermitSpotCapacity(), changes.getPermitSpotCapacity());
        addEdit(edits, "visitor pass hours", property.getVisitorPassDurationHours(), changes.getVisitorPassDurationHours());
        auditLog.record(AuditAction.PROPERTY_UPDATED, propertyId, "Edited the property " + property.getName() + ": "
                + (edits.isEmpty() ? "nothing changed" : String.join(", ", edits)));

        property.setName(changes.getName());
        property.setVisitorSpotCapacity(changes.getVisitorSpotCapacity());
        property.setPermitSpotCapacity(changes.getPermitSpotCapacity());
        property.setVisitorPassDurationHours(changes.getVisitorPassDurationHours());
        return propertyRepository.save(property);
    }

    // Uploads the property's map, or replaces the one it has
    @Transactional
    public Property uploadMap(UUID propertyId, byte[] image) {
        Property property = getOne(propertyId);
        String contentType = imageType(image);

        PropertyMap map = mapRepository.findById(propertyId).orElse(null);
        boolean replacing = map != null;
        if (replacing) {
            map.replace(contentType, image);
        } else {
            map = new PropertyMap(property, contentType, image);
        }
        mapRepository.save(map);

        property.setMapUploadedAt(Instant.now(clock));
        auditLog.record(AuditAction.MAP_UPLOADED, propertyId,
                (replacing ? "Replaced the map of " : "Uploaded a map for ") + property.getName()
                        + " (" + megabytes(image.length) + ")");
        return propertyRepository.save(property);
    }

    public PropertyMap getMap(UUID propertyId) {
        return mapRepository.findById(propertyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "This property has no map"));
    }

    @Transactional
    public void removeMap(UUID propertyId) {
        Property property = getOne(propertyId);
        PropertyMap map = getMap(propertyId);

        mapRepository.delete(map);
        property.setMapUploadedAt(null);
        propertyRepository.save(property);
        auditLog.record(AuditAction.MAP_REMOVED, propertyId, "Removed the map of " + property.getName());
    }

    // The type comes from the file's first bytes, not its name or the browser's label: a renamed PDF is still a PDF
    private String imageType(byte[] image) {
        if (image.length == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The file is empty");
        }
        if (image.length > MAX_MAP_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The map is " + megabytes(image.length) + ". The limit is 5 MB");
        }
        if (startsWith(image, PNG_START)) {
            return "image/png";
        }
        if (startsWith(image, JPEG_START)) {
            return "image/jpeg";
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The map must be a PNG or JPG image");
    }

    private static boolean startsWith(byte[] data, byte[] prefix) {
        return data.length >= prefix.length
                && Arrays.equals(data, 0, prefix.length, prefix, 0, prefix.length);
    }

    // Locale.US so it's "1.8 MB" on any server, never "1,8 MB"
    private static String megabytes(int bytes) {
        return String.format(Locale.US, "%.1f MB", bytes / (1024.0 * 1024.0));
    }

    // "visitor pass hours 24 → 12", only when the value really changed
    private void addEdit(List<String> edits, String label, Object before, Object after) {
        if (!Objects.equals(before, after)) {
            edits.add(label + " " + before + " → " + after);
        }
    }
}