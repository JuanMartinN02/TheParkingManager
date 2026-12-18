package com.esw.parkingmanager.model;

import jakarta.persistence.*;

import java.util.UUID;

// The map image of one property. Its own table, so the 1-5 MB image is only read when someone opens the map
@Entity
public class PropertyMap {

    // The map's id IS its property's id: a second map for the same property can't exist
    @Id
    private UUID propertyId;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    private Property property;

    @Column(nullable = false)
    private String contentType;

    // A Postgres bytea column. Not @Lob: on Postgres that's a separate "large object" that deleting the row leaves behind
    @Column(nullable = false)
    private byte[] image;

    protected PropertyMap() {
    }

    public PropertyMap(Property property, String contentType, byte[] image) {
        this.property = property;
        this.contentType = contentType;
        this.image = image;
    }

    public void replace(String contentType, byte[] image) {
        this.contentType = contentType;
        this.image = image;
    }

    public String getContentType() { return contentType; }

    public byte[] getImage() { return image; }
}