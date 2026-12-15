package com.flowlite.workflow;

import com.flowlite.common.BadRequestException;
import com.flowlite.common.ResourceNotFoundException;
import com.flowlite.common.VersionConflictException;
import com.flowlite.run.WorkflowRun;
import com.flowlite.run.WorkflowRunRepository;
import com.flowlite.validation.WorkflowValidator;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
public class WorkflowService {

    static final int MAX_DEFINITION_BYTES = 256 * 1024;

    private final WorkflowRepository workflows;
    private final WorkflowRunRepository runs;
    private final WorkflowValidator validator;
    private final JsonMapper json;
    private final Clock clock;

    public WorkflowService(WorkflowRepository workflows, WorkflowRunRepository runs, WorkflowValidator validator,
            JsonMapper json, Clock clock) {
        this.workflows = workflows;
        this.runs = runs;
        this.validator = validator;
        this.json = json;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<WorkflowSummary> list() {
        List<Workflow> all = workflows.findAllByOrderByUpdatedAtDesc();
        Map<Long, WorkflowRun> latestRuns = all.isEmpty()
                ? Map.of()
                : runs.findLatestForWorkflows(all.stream().map(Workflow::getId).toList()).stream()
                        .collect(Collectors.toMap(WorkflowRun::getWorkflowId, Function.identity()));
        return all.stream().map(workflow -> {
            WorkflowRun last = latestRuns.get(workflow.getId());
            return new WorkflowSummary(
                    workflow.getId(),
                    workflow.getName(),
                    workflow.getDescription(),
                    definitionOf(workflow).nodes().size(),
                    workflow.getUpdatedAt(),
                    last == null ? null : last.getStatus(),
                    last == null ? null : last.getStartedAt());
        }).toList();
    }

    @Transactional(readOnly = true)
    public WorkflowDetail get(long id) {
        return toDetail(find(id));
    }

    @Transactional
    public WorkflowDetail create(WorkflowRequest request) {
        Workflow workflow = new Workflow(request.name().strip(), clean(request.description()),
                serialize(request.definition()), clock.instant());
        return toDetail(workflows.saveAndFlush(workflow));
    }

    @Transactional
    public WorkflowDetail update(long id, WorkflowRequest request) {
        Workflow workflow = find(id);
        if (request.version() != null && request.version() != workflow.getVersion()) {
            throw new VersionConflictException(
                    "This workflow changed since you opened it. Reload to get the latest version before saving.");
        }
        workflow.update(request.name().strip(), clean(request.description()),
                serialize(request.definition()), clock.instant());
        return toDetail(workflows.saveAndFlush(workflow));
    }

    @Transactional
    public void delete(long id) {
        workflows.delete(find(id));
    }

    @Transactional(readOnly = true)
    public Workflow find(long id) {
        return workflows.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Workflow %d does not exist.".formatted(id)));
    }

    public WorkflowDefinition definitionOf(Workflow workflow) {
        return json.readValue(workflow.getDefinitionJson(), WorkflowDefinition.class);
    }

    private WorkflowDetail toDetail(Workflow workflow) {
        WorkflowDefinition definition = definitionOf(workflow);
        return new WorkflowDetail(workflow.getId(), workflow.getName(), workflow.getDescription(), definition,
                workflow.getVersion(), workflow.getCreatedAt(), workflow.getUpdatedAt(), validator.validate(definition));
    }

    private String serialize(WorkflowDefinition definition) {
        String text = json.writeValueAsString(definition);
        if (text.length() > MAX_DEFINITION_BYTES) {
            throw new BadRequestException("Workflows can be up to 256 KB. Trim the Start step's test input or remove steps.");
        }
        return text;
    }

    private static String clean(String description) {
        return description == null || description.isBlank() ? null : description.strip();
    }
}
