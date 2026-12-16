package br.com.marcoslab.lojasandrade;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class LojasAndradeApiApplication {
    public static void main(String[] args) {
        SpringApplication.run(LojasAndradeApiApplication.class, args);
    }
}
