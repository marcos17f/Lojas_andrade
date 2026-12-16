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
WORKDIR /app
COPY --from=build /app/target/lojasandrade-api-*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
