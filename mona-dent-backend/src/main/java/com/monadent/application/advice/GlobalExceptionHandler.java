package com.monadent.application.advice;

import com.monadent.contracts.auth.ErrorResponse;
import com.monadent.domain.exception.BaseException;
import com.monadent.domain.exception.ErrorCode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.sql.SQLException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler implements AuthenticationEntryPoint, AccessDeniedHandler {

    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final Pattern SIZE_MESSAGE = Pattern.compile("size must be between (\\d+) and (\\d+)");
    private static final Map<String, String> FIELD_LABELS = Map.ofEntries(
            Map.entry("name", "first name"),
            Map.entry("surname", "last name"),
            Map.entry("email", "email address"),
            Map.entry("phone", "phone number"),
            Map.entry("dateOfBirth", "date of birth"),
            Map.entry("address", "address"),
            Map.entry("calendarColor", "calendar color"),
            Map.entry("branchIds", "branch IDs"),
            Map.entry("branches", "branches"),
            Map.entry("role", "role"),
            Map.entry("status", "status"),
            Map.entry("passwordHash", "password hash"),
            Map.entry("appointmentDate", "appointment date"),
            Map.entry("durationMinutes", "duration in minutes"),
            Map.entry("idno", "IDNO"));

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException exception) throws IOException, ServletException {
        writeSecurityError(response, HttpStatus.UNAUTHORIZED, ErrorCode.AUTHENTICATION_REQUIRED);
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException exception) throws IOException, ServletException {
        writeSecurityError(response, HttpStatus.FORBIDDEN, ErrorCode.ACCESS_DENIED);
    }

    private void writeSecurityError(HttpServletResponse response, HttpStatus status, ErrorCode errorCode)
            throws IOException {
        response.setStatus(status.value());
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), errorResponse(status.value(), errorCode));
    }

    @ExceptionHandler(BaseException.class)
    public ResponseEntity<ErrorResponse> handleBaseException(BaseException ex) {
        return ResponseEntity.status(ex.getStatus())
                             .body(errorResponse(ex.getStatus(), ex.getErrorCode()));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrityViolation(DataIntegrityViolationException ex) {
        if (isUniqueConstraintViolation(ex)) {
            ErrorCode errorCode = duplicateErrorCode(ex);
            return ResponseEntity.status(HttpStatus.CONFLICT)
                                 .body(errorResponse(HttpStatus.CONFLICT.value(), errorCode));
        }

        log.error("Database constraint rejected a request", ex);
        return ResponseEntity.internalServerError()
                             .body(errorResponse(HttpStatus.INTERNAL_SERVER_ERROR.value(),
                                                 ErrorCode.INTERNAL_SERVER_ERROR));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult()
                           .getFieldErrors()
                           .stream()
                           .map(this::validationMessage)
                           .collect(Collectors.joining(", "));
        return ResponseEntity.badRequest()
                             .body(errorResponse(HttpStatus.BAD_REQUEST.value(),
                                                 ErrorCode.VALIDATION_FAILED,
                                                 message));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleUnreadableRequest(HttpMessageNotReadableException ex) {
        return ResponseEntity.badRequest()
                             .body(errorResponse(HttpStatus.BAD_REQUEST.value(), ErrorCode.INVALID_REQUEST));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
                             .body(errorResponse(HttpStatus.METHOD_NOT_ALLOWED.value(), ErrorCode.METHOD_NOT_ALLOWED));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnexpectedException(Exception ex) {
        if (isUniqueConstraintViolation(ex)) {
            ErrorCode errorCode = duplicateErrorCode(ex);
            return ResponseEntity.status(HttpStatus.CONFLICT)
                                 .body(errorResponse(HttpStatus.CONFLICT.value(), errorCode));
        }
        log.error("Unhandled API exception", ex);
        return ResponseEntity.internalServerError()
                             .body(errorResponse(HttpStatus.INTERNAL_SERVER_ERROR.value(),
                                                 ErrorCode.INTERNAL_SERVER_ERROR));
    }

    private ErrorResponse errorResponse(int status, ErrorCode errorCode) {
        return errorResponse(status, errorCode, errorCode.getMessage());
    }

    private ErrorResponse errorResponse(int status, ErrorCode errorCode, String message) {
        return new ErrorResponse().status(status)
                                  .errorType(errorCode.getErrorType())
                                  .message(message);
    }

    private String validationMessage(FieldError error) {
        String field = FIELD_LABELS.getOrDefault(error.getField(), error.getField());
        String code = error.getCode();
        int separator = code == null ? -1 : code.indexOf('.');
        String constraint = separator < 0 ? code : code.substring(0, separator);
        String message = switch (constraint == null ? "" : constraint) {
            case "NotBlank" -> "must not be blank";
            case "NotNull" -> "must not be null";
            case "Email" -> "must be a valid email address";
            case "Pattern" -> "must contain at least one non-whitespace character";
            case "Size" -> sizeMessage(error);
            default -> "is not valid";
        };
        return field + ": " + message;
    }

    private String sizeMessage(FieldError error) {
        String defaultMessage = error.getDefaultMessage();
        Matcher matcher = SIZE_MESSAGE.matcher(defaultMessage == null ? "" : defaultMessage);
        if (!matcher.matches()) {
            return "length is invalid";
        }
        return "length must be between " + matcher.group(1) + " and " + matcher.group(2);
    }

    private boolean isUniqueConstraintViolation(Throwable exception) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException sqlException && "23505".equals(sqlException.getSQLState())) {
                return true;
            }
        }
        return false;
    }

    private ErrorCode duplicateErrorCode(Throwable exception) {
        String constraintName = null;
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConstraintViolationException violation) {
                constraintName = violation.getConstraintName();
                break;
            }
        }
        String normalizedName = constraintName == null ? "" : constraintName.toLowerCase(Locale.ROOT);
        if (normalizedName.contains("users_email")) return ErrorCode.USER_ALREADY_EXISTS;
        if (normalizedName.contains("users_phone")) return ErrorCode.USER_PHONE_ALREADY_EXISTS;
        if (normalizedName.contains("patient_teeth_current_position")) return ErrorCode.DUPLICATE_PATIENT_TOOTH;
        return ErrorCode.DUPLICATE_VALUE;
    }
}
