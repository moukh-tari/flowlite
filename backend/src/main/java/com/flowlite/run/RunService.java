package com.flowlite.run;

import com.flowlite.common.BadRequestException;
import com.flowlite.engine.ExecutionResult;
import com.flowlite.engine.WorkflowEngine;
import com.flowlite.engine.handler.StartNodeHandler;
import com.flowlite.workflow.Workflow;
import com.flowlite.workflow.WorkflowDefinition;
import com.flowlite.workflow.WorkflowService;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

@Service
public class RunService {

    static final int MAX_INPUT_BYTES = 64 * 1024;
    static final int HISTORY_SIZE = 20;
    private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {
    };

    private final WorkflowService workflows;
    private final WorkflowRunRepository runs;
    private final WorkflowEngine engine;
    private final JsonMapper json;

    public RunService(WorkflowService workflows, WorkflowRunRepository runs, WorkflowEngine engine, JsonMapper json) {
        this.workflows = workflows;
        this.runs = runs;
        this.engine = engine;
        this.json = json;
    }

    /** Runs the saved version of a workflow and records the result. */
    @Transactional
    public RunResponse run(long workflowId, RunRequest request) {
        Workflow workflow = workflows.find(workflowId);
        WorkflowDefinition definition = workflows.definitionOf(workflow);
        Map<String, Object> input = resolveInput(definition, request);

        ExecutionResult result = engine.execute(definition, input);

        WorkflowRun run = runs.save(new WorkflowRun(workflow.getId(), workflow.getVersion(), result.status(),
                json.writeValueAsString(input), json.writeValueAsString(result), result.startedAt()));
        return new RunResponse(run.getId(), workflow.getId(), workflow.getVersion(), input, result);
    }

    @Transactional(readOnly = true)
    public List<RunResponse> history(long workflowId) {
        workflows.find(workflowId);
        return runs.findByWorkflowIdOrderByStartedAtDescIdDesc(workflowId, Limit.of(HISTORY_SIZE)).stream()
                .map(run -> new RunResponse(run.getId(), run.getWorkflowId(), run.getWorkflowVersion(),
                        json.readValue(run.getInputJson(), MAP),
                        json.readValue(run.getResultJson(), ExecutionResult.class)))
                .toList();
    }

    private Map<String, Object> resolveInput(WorkflowDefinition definition, RunRequest request) {
        Map<String, Object> input = request != null && request.input() != null
                ? request.input()
                : definition.startNode().map(StartNodeHandler::testInput).orElse(Map.of());
        if (json.writeValueAsBytes(input).length > MAX_INPUT_BYTES) {
            throw new BadRequestException("Run input can be up to 64 KB.");
        }
        return input;
    }
}
