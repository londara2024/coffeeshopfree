package com.morningbean.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.Map;

/** Error body of every non-2xx response: {@code {error, message, fields?}}. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(String error, String message, Map<String, String> fields) {
    public ApiError(String error, String message) {
        this(error, message, null);
    }
}
