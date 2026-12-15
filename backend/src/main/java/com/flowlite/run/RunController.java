package com.flowlite.run;

import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/workflows/{workflowId}/runs")
public class RunController {

    private final RunService service;

    public RunController(RunService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<RunResponse> run(@PathVariable long workflowId, @RequestBody(required = false) RunRequest request) {
        RunResponse run = service.run(workflowId, request);
        return ResponseEntity.created(URI.create("/api/workflows/%d/runs/%d".formatted(workflowId, run.id()))).body(run);
    }

    @GetMapping
    public List<RunResponse> history(@PathVariable long workflowId) {
        return service.history(workflowId);
    }
}
