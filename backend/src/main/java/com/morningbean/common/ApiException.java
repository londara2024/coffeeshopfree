package com.morningbean.common;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;

/** Application exception mapped to the contract's error body by {@link GlobalExceptionHandler}. */
public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final String code;
    private final Map<String, String> fields;

    public ApiException(HttpStatus status, String code, String message, Map<String, String> fields) {
        super(message);
        this.status = status;
        this.code = code;
        this.fields = fields;
    }

    public ApiException(HttpStatus status, String code, String message) {
        this(status, code, message, null);
    }

    public HttpStatus getStatus() { return status; }
    public String getCode() { return code; }
    public Map<String, String> getFields() { return fields; }

    public static ApiException notFound(String message) {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
    }

    public static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, "CONFLICT", message);
    }

    public static ApiException conflict(String field, String message) {
        return new ApiException(HttpStatus.CONFLICT, "CONFLICT", message, Map.of(field, message));
    }

    public static ApiException validation(String field, String message) {
        Map<String, String> f = new LinkedHashMap<>();
        f.put(field, message);
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", Msg.VALIDATION, f);
    }

    public static ApiException validation(Map<String, String> fields) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", Msg.VALIDATION, fields);
    }

    public static ApiException badRequest(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message);
    }

    public static ApiException unauthorized() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", Msg.UNAUTHORIZED);
    }

    public static ApiException invalidCredentials(String message) {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", message);
    }

    public static ApiException invalidCode(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CODE", message);
    }

    public static ApiException shopClosed() {
        return new ApiException(HttpStatus.LOCKED, "SHOP_CLOSED", Msg.SHOP_CLOSED);
    }
}
