package com.flowlite.sample;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** @param enabled load the bundled sample workflows when the database has none */
@ConfigurationProperties("flowlite.samples")
public record SampleProperties(boolean enabled) {
}
