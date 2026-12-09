# syntax=docker/dockerfile:1
# Multi-stage build. Layers are ordered from "changes rarely" to "changes often", so a code change only rebuilds the
# last layers. Dependencies live in a normal layer (not a cache mount) so CI can reuse it through the GHA layer cache.

ARG JAVA_VERSION=25

# ---- 1. dependencies: rebuilt only when pom.xml or the wrapper changes ----
FROM eclipse-temurin:${JAVA_VERSION}-jdk AS deps
WORKDIR /workspace
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN ./mvnw -B -q dependency:go-offline

# ---- 2. build: tests and quality gates already ran in CI, here we only package ----
FROM deps AS build
COPY src/ src/
RUN ./mvnw -B -q package -DskipTests -Dspotless.check.skip=true -Dcheckstyle.skip=true -Djacoco.skip=true \
 && java -Djarmode=tools -jar target/*.jar extract --layers --launcher --destination extracted

# ---- 3. runtime: JRE only, non-root, Spring Boot layers from least to most frequently changed ----
FROM eclipse-temurin:${JAVA_VERSION}-jre AS runtime
RUN groupadd --system stride && useradd --system --gid stride stride
WORKDIR /app
COPY --from=build /workspace/extracted/dependencies/ ./
COPY --from=build /workspace/extracted/spring-boot-loader/ ./
COPY --from=build /workspace/extracted/snapshot-dependencies/ ./
COPY --from=build /workspace/extracted/application/ ./
USER stride
EXPOSE 8080
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
