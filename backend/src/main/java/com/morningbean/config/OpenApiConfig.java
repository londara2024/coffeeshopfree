package com.morningbean.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MapSchema;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import java.util.List;
import org.springdoc.core.customizers.GlobalOpenApiCustomizer;
import org.springdoc.core.models.GroupedOpenApi;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Swagger / OpenAPI 3 documentation.
 *
 * <ul>
 *   <li>Swagger UI: {@code /swagger-ui.html}</li>
 *   <li>OpenAPI JSON: {@code /v3/api-docs} (all) and {@code /v3/api-docs/{group}}</li>
 * </ul>
 *
 * Shop and admin endpoints are marked with the {@code bearerAuth} (JWT) scheme. Every operation also
 * documents the shared error body ({@code ApiError}).
 */
@Configuration
public class OpenApiConfig {

    public static final String BEARER = "bearerAuth";
    private static final String ERROR_REF = "#/components/schemas/ApiError";

    private static final String INTRO = """
            REST API for **Home Coffee**, a QR-menu & ordering platform for coffee shops in Cambodia.
            One API serves three websites: the customer menu, the shop-owner dashboard and the admin panel.

            """;

    /** Dev only: the seeded demo logins, so the endpoints can be tried at once. */
    private static final String LOGIN_DEV = """
            ### How to try a protected endpoint
            1. Call a login endpoint under **2. Auth**:
               * shop owner: `POST /api/auth/shop/login` with `{"phone":"012345678","password":"123456"}`
               * admin: `POST /api/auth/admin/login` with `{"email":"admin@morningbean.local","password":"Admin@123","code":""}`
            2. Copy `token` from the response.
            3. Click **Authorize** (top right), paste the token (without the word `Bearer`) and press *Authorize*.

            """;

    /** Production: no logins or passwords in the public docs. */
    private static final String LOGIN_PRODUCTION = """
            ### How to try a protected endpoint
            1. Call a login endpoint under **2. Auth** with your own account:
               * shop owner: `POST /api/auth/shop/login` with `{"phone":"<phone>","password":"<password>"}`
               * admin: `POST /api/auth/admin/login` with `{"email":"<email>","password":"<password>","code":"<2FA code>"}`
            2. Copy `token` from the response.
            3. Click **Authorize** (top right), paste the token (without the word `Bearer`) and press *Authorize*.

            """;

    private static final String CONVENTIONS = """
            Shop tokens last 7 days and admin tokens last 12 hours. `/api/shop/**` needs a shop token and
            `/api/admin/**` needs an admin token.

            ### Conventions
            * Errors always return `{ "error": "CODE", "message": "Khmer text", "fields": {...} }`.
            * `priceUsd` is a number with 2 decimals and `priceKhr` is an integer.
            * Dates are ISO-8601 with the `+07:00` (Asia/Phnom_Penh) offset.
            * Enums are UPPER_CASE strings.
            """;

    private static final String DEMO_DEV = """

            Demo data (logins above, menu at `/api/public/shops/morningbean`) exists when the dev seed is enabled.
            """;

    /** The Swagger page text; with APP_ENV=production it shows no demo logins or passwords. */
    static String description(boolean production) {
        return production
                ? INTRO + LOGIN_PRODUCTION + CONVENTIONS
                : INTRO + LOGIN_DEV + CONVENTIONS + DEMO_DEV;
    }

    @Bean
    OpenAPI morningBeanOpenApi(AppProperties props) {
        Schema<?> apiError = new ObjectSchema()
                .description("Error body returned by every non-2xx response")
                .addProperty("error", new StringSchema().example("VALIDATION")
                        .description("Machine-readable code, e.g. VALIDATION, UNAUTHORIZED, NOT_FOUND, CONFLICT, SHOP_CLOSED"))
                .addProperty("message", new StringSchema().example("សូមពិនិត្យព័ត៌មានដែលបានបញ្ចូល")
                        .description("Message in Khmer that can be shown to the user"))
                .addProperty("fields", new MapSchema().additionalProperties(new StringSchema())
                        .nullable(true).description("Per-field validation messages (only for VALIDATION)"));
        apiError.setRequired(List.of("error", "message"));

        return new OpenAPI()
                .info(new Info()
                        .title("Home Coffee API")
                        .version("0.1.0")
                        .description(description(props.isProduction())))
                .servers(List.of(new Server().url(props.publicBaseUrl()).description("This server")))
                .components(new Components()
                        .addSecuritySchemes(BEARER, new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("JWT from /api/auth/shop/login or /api/auth/admin/login"))
                        .addSchemas("ApiError", apiError));
    }

    // ---- groups (dropdown "Select a definition" in Swagger UI) ----

    @Bean
    GroupedOpenApi allApi() {
        return GroupedOpenApi.builder().group("1-all").displayName("1. All endpoints")
                .pathsToMatch("/api/**").build();
    }

    @Bean
    GroupedOpenApi customerApi() {
        return GroupedOpenApi.builder().group("2-customer").displayName("2. Customer site (public)")
                .pathsToMatch("/api/public/**").build();
    }

    @Bean
    GroupedOpenApi shopApi() {
        return GroupedOpenApi.builder().group("3-shop").displayName("3. Shop-owner site")
                .pathsToMatch("/api/auth/shop/**", "/api/shop/**").build();
    }

    @Bean
    GroupedOpenApi adminApi() {
        return GroupedOpenApi.builder().group("4-admin").displayName("4. Admin site")
                .pathsToMatch("/api/auth/admin/**", "/api/admin/**").build();
    }

    /** Adds the JWT requirement to protected paths and documents the standard error responses. */
    @Bean
    GlobalOpenApiCustomizer securityAndErrorResponses() {
        return openApi -> {
            if (openApi.getPaths() == null) return;
            openApi.getPaths().forEach((path, item) -> item.readOperationsMap().forEach((method, op) -> {
                boolean secured = path.startsWith("/api/shop") || path.startsWith("/api/admin");
                if (secured && (op.getSecurity() == null || op.getSecurity().isEmpty())) {
                    op.addSecurityItem(new SecurityRequirement().addList(BEARER));
                }
                ApiResponses responses = op.getResponses() == null ? new ApiResponses() : op.getResponses();
                op.setResponses(responses);

                boolean hasInput = op.getRequestBody() != null || (op.getParameters() != null && !op.getParameters().isEmpty());
                if (hasInput) addError(responses, "400", "Validation error (`VALIDATION`) or invalid input");
                if (secured) {
                    addError(responses, "401", "Missing, invalid or expired token (`UNAUTHORIZED`)");
                    addError(responses, "403", "Token has the wrong role (`FORBIDDEN`)");
                }
                if (path.contains("{")) addError(responses, "404", "Not found, or belongs to another shop (`NOT_FOUND`)");
                if (path.endsWith("/login")) addError(responses, "401", "Wrong login or password (`INVALID_CREDENTIALS`)");
                if (path.equals("/api/public/shops/{slug}/orders") && method == PathItem.HttpMethod.POST) {
                    addError(responses, "423", "The shop is closed (`SHOP_CLOSED`)");
                }
                if (path.equals("/api/shop/telegram/test")) addError(responses, "400", "Telegram is not linked (`TELEGRAM_NOT_LINKED`)");
                if (isCreateWithUniqueValue(path, method)) addError(responses, "409", "Already exists (`CONFLICT`)");
            }));
        };
    }

    private static boolean isCreateWithUniqueValue(String path, PathItem.HttpMethod method) {
        if (method != PathItem.HttpMethod.POST) return false;
        return path.equals("/api/auth/shop/register")
                || path.equals("/api/shop/subscription/payments")
                || path.endsWith("/approve")
                || path.endsWith("/reject");
    }

    private static void addError(ApiResponses responses, String code, String description) {
        if (responses.containsKey(code)) return;
        responses.addApiResponse(code, new ApiResponse()
                .description(description)
                .content(new Content().addMediaType(org.springframework.http.MediaType.APPLICATION_JSON_VALUE,
                        new MediaType().schema(new Schema<>().$ref(ERROR_REF)))));
    }
}
