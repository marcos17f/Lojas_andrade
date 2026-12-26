# Build
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q package -DskipTests

# Execução
FROM eclipse-temurin:21-jre
ENV TZ=America/Sao_Paulo
# 512 MB no Render: heap em 45% (~230 MB; em uso ~110 MB) e o resto limitado (classes ~100 MB, código compilado, pilhas).
# Medido com PostgreSQL 18 local: ~435 MB no total com heap de 256 MB; os 65% de antes passavam de 512 MB e derrubavam a API (25/12).
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=45.0 -XX:+UseSerialGC -XX:MaxMetaspaceSize=160m -XX:ReservedCodeCacheSize=64m -Xss512k -XX:+ExitOnOutOfMemoryError"
RUN groupadd -r app && useradd -r -g app app
WORKDIR /app
COPY --from=build /app/target/lojasandrade-api-*.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
