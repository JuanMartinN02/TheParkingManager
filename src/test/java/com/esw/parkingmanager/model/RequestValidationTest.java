package com.esw.parkingmanager.model;

import com.esw.parkingmanager.dto.*;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import java.util.List;

import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

class RequestValidationTest {

    // The same validator Spring runs on @Valid, without starting Spring
    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void completeVehicleIsValid() {
        assertThat(validator.validate(vehicle("Toyota", 2020))).isEmpty();
    }

    @Test
    void vehicleWithoutMakeIsRejected() {
        assertThat(invalidFields(validator.validate(vehicle("   ", 2020)))).containsExactly("make");
    }

    @Test
    void vehicleYearMustBeRealistic() {
        assertThat(invalidFields(validator.validate(vehicle("Toyota", 20219)))).containsExactly("year");
    }

    @Test
    void vehicleWithOnlyPlateAndMakeIsValid() {
        // Legacy cars have plate + make only (status.md, E1)
        assertThat(validator.validate(new VehicleRequest("ABC123", "Toyota", null, null, null, null))).isEmpty();
    }

    @Test
    void emptyOptionalFieldsAreStoredAsNull() {
        Vehicle vehicle = new VehicleRequest("ABC123", "Toyota", "  ", null, "", " ").toEntity();
        assertThat(vehicle.getModel()).isNull();
        assertThat(vehicle.getColor()).isNull();
        assertThat(vehicle.getNotes()).isNull();
    }

    @Test
    void notesLongerThan200CharactersAreRejected() {
        VehicleRequest request = new VehicleRequest("ABC123", "Toyota", null, null, null, "x".repeat(201));
        assertThat(invalidFields(validator.validate(request))).containsExactly("notes");
    }

    @Test
    void apartmentWithoutLimitIsRejectedNotZero() {
        // maxVehicles missing, like a JSON body that forgot it
        ApartmentRequest request = new ApartmentRequest("301", null, 2);
        assertThat(invalidFields(validator.validate(request))).containsExactly("maxVehicles");
    }

    @Test
    void negativeLimitIsRejected() {
        ApartmentRequest request = new ApartmentRequest("301", -3, 2);
        assertThat(invalidFields(validator.validate(request))).containsExactly("maxVehicles");
    }

    @Test
    void everyBulkApartmentRowIsValidated() {
        BulkApartmentRequest request = new BulkApartmentRequest(List.of(
                new ApartmentRequest("101", 1, 1),
                new ApartmentRequest("102", -1, 1)));
        // The path names the row, so the screen can say which line is wrong
        assertThat(invalidFields(validator.validate(request))).containsExactly("apartments[1].maxVehicles");
    }

    @Test
    void propertyPassDurationMustBePositive() {
        PropertyRequest request = new PropertyRequest("Prop A", 10, 20, 0, null);
        assertThat(invalidFields(validator.validate(request))).containsExactly("visitorPassDurationHours");
    }

    @Test
    void userEmailMustLookLikeAnEmail() {
        CreateUserRequest request = new CreateUserRequest("not-an-email", "Ana Lopez", null,
                Role.TOWING_OPERATOR, null, null);
        assertThat(invalidFields(validator.validate(request))).containsExactly("email");
    }

    @Test
    void userNeedsAName() {
        CreateUserRequest request = new CreateUserRequest("ana@test.com", " ", null,
                Role.TOWING_OPERATOR, null, null);
        assertThat(invalidFields(validator.validate(request))).containsExactly("name");
    }

    // Records can't be changed after creation, so each test builds the one it needs
    private VehicleRequest vehicle(String make, Integer year) {
        return new VehicleRequest("ABC123", make, "Corolla", year, "White", null);
    }

    @Test
    void visitorPassNeedsAPlate() {
        assertThat(invalidFields(validator.validate(new VisitorPassRequest("  ", "Toyota", "Red")))).containsExactly("plate");
    }

    @Test
    void visitorPassOnlyNeedsThePlate() {
        assertThat(validator.validate(new VisitorPassRequest("ABC123", null, null))).isEmpty();
    }

    @Test
    void visitorPassTextHasALimit() {
        VisitorPassRequest request = new VisitorPassRequest("ABC123", "x".repeat(51), "Red");
        assertThat(invalidFields(validator.validate(request))).containsExactly("make");
    }

    @Test
    void emptyVisitorCarDetailsAreStoredAsNull() {
        VisitorPass pass = new VisitorPassRequest("ABC123", " ", "").toEntity();
        assertThat(pass.getMake()).isNull();
        assertThat(pass.getColor()).isNull();
    }

    @Test
    void everyBulkResidentRowIsValidated() {
        BulkResidentRequest request = new BulkResidentRequest(List.of(
                new BulkResidentRow("301", "Ana Lopez", "ana@test.com", null),
                new BulkResidentRow("302", "Ben Ortiz", "not-an-email", null)));
        assertThat(invalidFields(validator.validate(request))).containsExactly("residents[1].email");
    }

    private <T> Set<String> invalidFields(Set<ConstraintViolation<T>> violations) {
        return violations.stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(Collectors.toSet());
    }
}