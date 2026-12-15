package com.flowlite.run;

import com.flowlite.engine.RunStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** One recorded execution of a saved workflow. The full result is kept as JSON. */
@Entity
@Table(name = "workflow_runs")
public class WorkflowRun {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "workflow_id", nullable = false, updatable = false)
    private Long workflowId;

    @Column(name = "workflow_version", nullable = false, updatable = false)
    private long workflowVersion;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, updatable = false)
    private RunStatus status;

    @Column(name = "input", nullable = false, updatable = false, columnDefinition = "text")
    private String inputJson;

    @Column(name = "result", nullable = false, updatable = false, columnDefinition = "text")
    private String resultJson;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt;

    protected WorkflowRun() {
    }

    public WorkflowRun(Long workflowId, long workflowVersion, RunStatus status, String inputJson, String resultJson,
            Instant startedAt) {
        this.workflowId = workflowId;
        this.workflowVersion = workflowVersion;
        this.status = status;
        this.inputJson = inputJson;
        this.resultJson = resultJson;
        this.startedAt = startedAt;
    }

    public Long getId() {
        return id;
    }

    public Long getWorkflowId() {
        return workflowId;
    }

    public long getWorkflowVersion() {
        return workflowVersion;
    }

    public RunStatus getStatus() {
        return status;
    }

    public String getInputJson() {
        return inputJson;
    }

    public String getResultJson() {
        return resultJson;
    }

    public Instant getStartedAt() {
        return startedAt;
    }
}
