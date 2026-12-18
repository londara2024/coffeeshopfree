# syntax=docker/dockerfile:1
# Morning Bean API — multi-stage build
#   Stage 1 (build): compile + package the Spring Boot jar with Maven (JDK 17)
#   Stage 2 (run):   small JRE 17 image that only contains the jar
#
# Build:  docker build -t morning-bean-api ./backend
# Run:    docker compose up -d --build        (from the repository root; also starts PostgreSQL)

############################
# 1) Build
############################
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /workspace

# Download dependencies first (cached while pom.xml is unchanged)
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -B -q dependency:go-offline

# Compile and package (tests run in CI / locally with `mvn test`)
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -q -DskipTests package \
 && cp target/morning-bean-api-*.jar /workspace/app.jar

############################
# 2) Run
############################
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app

# Non-root user + writable folder for uploaded images
RUN groupadd --system app \
 && useradd --system --gid app --home /app app \
 && mkdir -p /app/uploads \
 && chown -R app:app /app

COPY --from=build --chown=app:app /workspace/app.jar /app/app.jar

ENV TZ=Asia/Phnom_Penh \
    UPLOAD_DIR=/app/uploads \
    JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"

USER app
EXPOSE 8080
VOLUME ["/app/uploads"]

# Healthy when Spring Boot reports UP (uses bash's /dev/tcp, so no curl needed)
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
  CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/${PORT:-8080} && printf "GET /actuator/health HTTP/1.0\r\nHost: localhost\r\n\r\n" >&3 && grep -q "\"UP\"" <&3'

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
