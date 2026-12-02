package com.monadent.application.advice;

import com.monadent.contracts.auth.ErrorResponse;
import com.monadent.domain.exception.BaseException;
import com.monadent.domain.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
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
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    private static final Pattern SIZE_MESSAGE = Pattern.compile("size must be between (\\d+) and (\\d+)");
    private static final Map<String, String> FIELD_LABELS = Map.ofEntries(
            Map.entry("name", "nume"),
            Map.entry("surname", "prenume"),
            Map.entry("email", "adresă de e-mail"),
            Map.entry("phone", "telefon"),
            Map.entry("dateOfBirth", "data nașterii"),
            Map.entry("address", "adresă"),
            Map.entry("calendarColor", "culoare calendar"),
            Map.entry("branchIds", "ID-uri filiale"),
            Map.entry("branches", "filiale"),
            Map.entry("role", "rol"),
            Map.entry("status", "stare"),
            Map.entry("passwordHash", "hash-ul parolei"),
            Map.entry("appointmentDate", "data programării"),
            Map.entry("durationMinutes", "durata în minute"),
            Map.entry("idno", "IDNO"));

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
            case "NotBlank" -> "nu trebuie să fie necompletat";
            case "NotNull" -> "nu trebuie să fie null";
            case "Email" -> "trebuie să fie o adresă de e-mail validă";
            case "Pattern" -> "trebuie să conțină cel puțin un caracter care nu este spațiu";
            case "Size" -> sizeMessage(error);
            default -> "valoarea nu este validă";
        };
        return field + ": " + message;
    }

    private String sizeMessage(FieldError error) {
        String defaultMessage = error.getDefaultMessage();
        Matcher matcher = SIZE_MESSAGE.matcher(defaultMessage == null ? "" : defaultMessage);
        if (!matcher.matches()) {
            return "dimensiunea nu este validă";
        }
        return "dimensiunea trebuie să fie între " + matcher.group(1) + " și " + matcher.group(2);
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
        if (normalizedName.contains("ip_allowlist_entries_ip_address")) return ErrorCode.IP_ADDRESS_ALREADY_EXISTS;
        if (normalizedName.contains("patient_teeth_current_position")) return ErrorCode.DUPLICATE_PATIENT_TOOTH;
        return ErrorCode.DUPLICATE_VALUE;
    }
}
