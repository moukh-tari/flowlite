package com.flowlite.run;

import com.flowlite.engine.ExecutionResult;
import java.util.Map;

public record RunResponse(Long id, Long workflowId, long workflowVersion, Map<String, Object> input, ExecutionResult result) {
}
