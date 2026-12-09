package com.esw.parkingmanager.service;

import com.esw.parkingmanager.model.AuditAction;
import com.esw.parkingmanager.model.Property;
import com.esw.parkingmanager.repository.PropertyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
public class PropertyService {

    private final PropertyRepository propertyRepository;
    private final AuditLogService auditLog;

    public PropertyService(PropertyRepository propertyRepository, AuditLogService auditLog) {
        this.propertyRepository = propertyRepository;
        this.auditLog = auditLog;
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
        addEdit(edits, "map", property.getMapPdfUrl(), changes.getMapPdfUrl());
        auditLog.record(AuditAction.PROPERTY_UPDATED, propertyId, "Edited the property " + property.getName() + ": "
                + (edits.isEmpty() ? "nothing changed" : String.join(", ", edits)));

        property.setName(changes.getName());
        property.setVisitorSpotCapacity(changes.getVisitorSpotCapacity());
        property.setPermitSpotCapacity(changes.getPermitSpotCapacity());
        property.setVisitorPassDurationHours(changes.getVisitorPassDurationHours());
        property.setMapPdfUrl(changes.getMapPdfUrl());
        return propertyRepository.save(property);
    }

    // "visitor pass hours 24 → 12", only when the value really changed
    private void addEdit(List<String> edits, String label, Object before, Object after) {
        if (!Objects.equals(before, after)) {
            edits.add(label + " " + before + " → " + after);
        }
    }
}