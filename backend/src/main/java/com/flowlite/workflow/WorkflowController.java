package com.flowlite.workflow;

import com.flowlite.validation.ValidationReport;
import com.flowlite.validation.WorkflowValidator;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/workflows")
public class WorkflowController {

    private final WorkflowService service;
    private final WorkflowValidator validator;

    public WorkflowController(WorkflowService service, WorkflowValidator validator) {
        this.service = service;
        this.validator = validator;
    }

    @GetMapping
    public List<WorkflowSummary> list() {
        return service.list();
    }

    @GetMapping("/{id}")
    public WorkflowDetail get(@PathVariable long id) {
        return service.get(id);
    }

    @PostMapping
    public ResponseEntity<WorkflowDetail> create(@Valid @RequestBody WorkflowRequest request) {
        WorkflowDetail created = service.create(request);
        return ResponseEntity.created(URI.create("/api/workflows/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    public WorkflowDetail update(@PathVariable long id, @Valid @RequestBody WorkflowRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    /** Checks an unsaved definition. The editor calls this as the user edits. */
    @PostMapping("/validate")
    public ValidationReport validate(@Valid @RequestBody WorkflowDefinition definition) {
        return validator.validate(definition);
    }
}
