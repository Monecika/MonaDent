package com.monadent.domain.exception;

public enum ErrorCode {
    INVALID_CREDENTIALS("Authentication failed", "The email address or password is incorrect"),
    AUTHENTICATION_REQUIRED("Authentication required", "Authentication is required"),
    ACCESS_DENIED("Access denied", "You do not have permission to perform this action"),
    CURRENT_PASSWORD_INCORRECT("Authentication failed", "The current password is incorrect"),
    USER_NOT_FOUND("Not found", "User not found"),
    PATIENT_NOT_FOUND("Not found", "Patient not found"),
    BRANCH_NOT_FOUND("Not found", "Branch not found"),
    APPOINTMENT_NOT_FOUND("Not found", "Appointment not found"),
    DOCTOR_NOT_FOUND("Not found", "Doctor not found"),
    ASSIGNED_USER_NOT_FOUND("Not found", "Assigned user not found"),
    PATIENT_TOOTH_NOT_FOUND("Not found", "Patient tooth not found"),
    INVALID_BRANCH_UPDATE("Invalid branch update", "At least a name or address must be provided"),
    BRANCH_IN_USE("Branch is in use", "A branch cannot be deleted while it has appointments or visits"),
    DATE_OF_BIRTH_IN_FUTURE("Invalid date of birth", "Date of birth cannot be in the future"),
    USER_ALREADY_EXISTS("User already exists", "A user with this email address already exists"),
    USER_PHONE_ALREADY_EXISTS("Phone number already exists", "A user with this phone number already exists"),
    DUPLICATE_VALUE("Duplicate value", "This value is already in use"),
    BRANCH_ASSIGNMENT_REQUIRED("Invalid branch", "At least one branch must be assigned"),
    SPECIFIED_BRANCH_NOT_FOUND("Invalid branch", "The specified branch does not exist"),
    ASSIGNED_USER_BRANCH_MISMATCH("Invalid user", "The assigned user must belong to the appointment's branch"),
    DUPLICATE_PATIENT_TOOTH("Duplicate patient tooth", "A tooth of this type already exists in this position"),
    INVALID_TOOTH_NUMBER("Invalid tooth", "The tooth number is not valid for the specified type"),
    INVALID_TOOTH_FINDINGS("Invalid tooth findings", "This combination of tooth findings is not clinically valid"),
    VALIDATION_FAILED("Validation failed", "Validation failed"),
    INVALID_REQUEST("Invalid request", "The request body is missing or has an invalid format"),
    METHOD_NOT_ALLOWED("Method not allowed", "This HTTP method is not supported"),
    INTERNAL_SERVER_ERROR("Internal server error", "An unexpected error occurred");

    private final String errorType;
    private final String message;

    ErrorCode(String errorType, String message) {
        this.errorType = errorType;
        this.message = message;
    }

    public String getErrorType() { return errorType; }
    public String getMessage() { return message; }
}
