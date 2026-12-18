package com.esw.parkingmanager.repository;

import com.esw.parkingmanager.model.PropertyMap;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

// The id is the property's id, so findById(propertyId) finds a property's map
public interface PropertyMapRepository extends JpaRepository<PropertyMap, UUID> {
}