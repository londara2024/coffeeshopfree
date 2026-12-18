package com.morningbean.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.morningbean.common.ApiError;
import com.morningbean.common.Msg;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.MediaType;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

/** JSON 401/403 bodies instead of the default HTML/empty responses. */
@Component
public class JsonSecurityHandlers {
    private final ObjectMapper objectMapper;

    public JsonSecurityHandlers(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public AuthenticationEntryPoint entryPoint() {
        return (request, response, ex) -> write(response, HttpServletResponse.SC_UNAUTHORIZED,
                new ApiError("UNAUTHORIZED", Msg.UNAUTHORIZED));
    }

    public AccessDeniedHandler accessDeniedHandler() {
        return (request, response, ex) -> write(response, HttpServletResponse.SC_FORBIDDEN,
                new ApiError("FORBIDDEN", Msg.FORBIDDEN));
    }

    /** Writes a JSON error body (also used by {@link RateLimitFilter}). */
    public void write(HttpServletResponse response, int status, ApiError body) throws IOException {
        if (response.isCommitted()) return;
        response.setStatus(status);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), body);
    }
}
