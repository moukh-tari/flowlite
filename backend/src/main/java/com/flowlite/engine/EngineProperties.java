package com.flowlite.engine;

import jakarta.validation.constraints.Min;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * @param maxSteps safety limit on steps per run. Validation already rejects
 *                 loops, so this only guards against bugs in future node types.
 */
@Validated
@ConfigurationProperties("flowlite.engine")
public record EngineProperties(@Min(1) Integer maxSteps) {

    public EngineProperties {
        maxSteps = maxSteps == null ? 500 : maxSteps;
    }
}
