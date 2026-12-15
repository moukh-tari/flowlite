package com.flowlite.workflow;

import com.flowlite.validation.ValidationReport;
import java.time.Instant;

public record WorkflowDetail(
        Long id,
        String name,
        String description,
        WorkflowDefinition definition,
        long version,
        Instant createdAt,
        Instant updatedAt,
        ValidationReport validation) {
}
