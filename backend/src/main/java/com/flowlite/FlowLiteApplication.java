package com.flowlite;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class FlowLiteApplication {

    public static void main(String[] args) {
        SpringApplication.run(FlowLiteApplication.class, args);
    }
}
