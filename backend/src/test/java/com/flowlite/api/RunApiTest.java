package com.flowlite.api;

import static com.flowlite.support.Bodies.INCOMPLETE_DEFINITION;
import static com.flowlite.support.Bodies.ORDER_DEFINITION;
import static com.flowlite.support.Bodies.workflow;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.flowlite.support.ApiTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class RunApiTest extends ApiTest {

    private long create(String definition) throws Exception {
        String body = mvc.perform(post("/api/workflows").contentType(MediaType.APPLICATION_JSON)
                        .content(workflow("Order routing", definition)))
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    @Test
    void runsWithTheStartStepTestInput() throws Exception {
        long id = create(ORDER_DEFINITION);

        mvc.perform(post("/api/workflows/{id}/runs", id))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.workflowVersion").value(0))
                .andExpect(jsonPath("$.input.order.id").value("SO-9"))
                .andExpect(jsonPath("$.result.status").value("SUCCEEDED"))
                .andExpect(jsonPath("$.result.outcome").value("Needs review"))
                .andExpect(jsonPath("$.result.steps[*].nodeId").value(contains("start", "check", "warn", "review")))
                .andExpect(jsonPath("$.result.traversedEdgeIds").value(contains("e1", "e2", "e3")))
                .andExpect(jsonPath("$.result.nodeStatuses.approved").value("SKIPPED"))
                .andExpect(jsonPath("$.result.logs[2].level").value("WARN"))
                .andExpect(jsonPath("$.result.logs[2].message").value("Order SO-9 is over the limit"));
    }

    @Test
    void runsWithInputFromTheRequest() throws Exception {
        long id = create(ORDER_DEFINITION);

        mvc.perform(post("/api/workflows/{id}/runs", id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"input\": {\"order\": {\"id\": \"SO-10\", \"total\": 12}}}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.result.outcome").value("Approved"))
                .andExpect(jsonPath("$.result.nodeStatuses.warn").value("SKIPPED"));
    }

    @Test
    void recordsFailedRuns() throws Exception {
        long id = create(ORDER_DEFINITION);

        mvc.perform(post("/api/workflows/{id}/runs", id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"input\": {\"order\": {\"total\": \"lots\"}}}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.result.status").value("FAILED"))
                .andExpect(jsonPath("$.result.nodeStatuses.check").value("FAILED"))
                .andExpect(jsonPath("$.result.error").value(org.hamcrest.Matchers.containsString("Expected a number")));

        assertThat(jdbc.queryForObject("SELECT status FROM workflow_runs", String.class)).isEqualTo("FAILED");
    }

    @Test
    void refusesToRunAnIncompleteWorkflow() throws Exception {
        long id = create(INCOMPLETE_DEFINITION);

        mvc.perform(post("/api/workflows/{id}/runs", id))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.title").value("Workflow is incomplete"))
                .andExpect(jsonPath("$.validation.valid").value(false))
                .andExpect(jsonPath("$.validation.issues[*].code").value(org.hamcrest.Matchers.hasItem("MISSING_END")));

        assertThat(jdbc.queryForObject("SELECT count(*) FROM workflow_runs", Long.class)).isZero();
    }

    @Test
    void keepsRunHistoryNewestFirst() throws Exception {
        long id = create(ORDER_DEFINITION);
        mvc.perform(post("/api/workflows/{id}/runs", id)).andExpect(status().isCreated());
        mvc.perform(post("/api/workflows/{id}/runs", id).contentType(MediaType.APPLICATION_JSON)
                .content("{\"input\": {\"order\": {\"id\": \"SO-11\", \"total\": 5}}}")).andExpect(status().isCreated());

        mvc.perform(get("/api/workflows/{id}/runs", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].input.order.id").value("SO-11"))
                .andExpect(jsonPath("$[0].result.outcome").value("Approved"))
                .andExpect(jsonPath("$[1].result.outcome").value("Needs review"));
    }

    @Test
    void rejectsOversizedInput() throws Exception {
        long id = create(ORDER_DEFINITION);
        String big = "x".repeat(70_000);

        mvc.perform(post("/api/workflows/{id}/runs", id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"input\": {\"blob\": \"" + big + "\"}}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Run input can be up to 64 KB."));
    }

    @Test
    void runningAnUnknownWorkflowIsNotFound() throws Exception {
        mvc.perform(post("/api/workflows/404/runs")).andExpect(status().isNotFound());
        mvc.perform(get("/api/workflows/404/runs")).andExpect(status().isNotFound());
    }
}
