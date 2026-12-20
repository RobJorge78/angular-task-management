# syntax=docker/dockerfile:1

FROM maven:3.9-eclipse-temurin-21 AS build

WORKDIR /app

COPY pom.xml .
COPY src ./src

RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -ntp -Dmaven.test.skip=true package && \
    cp target/backend-*.jar /tmp/taskflow.jar

FROM eclipse-temurin:21-jre-jammy AS runtime

RUN apt-get update && \
    apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/* && \
    groupadd --system taskflow && \
    useradd --system --gid taskflow --no-create-home taskflow

WORKDIR /app

COPY --from=build --chown=taskflow:taskflow \
    /tmp/taskflow.jar /app/app.jar

USER taskflow

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]