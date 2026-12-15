package com.flowlite.api;

import static com.flowlite.support.Bodies.INCOMPLETE_DEFINITION;
import static com.flowlite.support.Bodies.ORDER_DEFINITION;
import static com.flowlite.support.Bodies.workflow;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.flowlite.support.ApiTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class WorkflowApiTest extends ApiTest {

    private long create(String name, String definition) throws Exception {
        String body = mvc.perform(post("/api/workflows").contentType(MediaType.APPLICATION_JSON)
                        .content(workflow(name, definition)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    @Test
    void createsAndReadsBackAWorkflow() throws Exception {
        mvc.perform(post("/api/workflows").contentType(MediaType.APPLICATION_JSON)
                        .content(workflow("  Order routing  ", ORDER_DEFINITION)))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", org.hamcrest.Matchers.startsWith("/api/workflows/")))
                .andExpect(jsonPath("$.name").value("Order routing"))
                .andExpect(jsonPath("$.version").value(0))
                .andExpect(jsonPath("$.validation.valid").value(true));

        long id = jdbc.queryForObject("SELECT id FROM workflows", Long.class);
        mvc.perform(get("/api/workflows/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.definition.nodes", hasSize(5)))
                .andExpect(jsonPath("$.definition.nodes[0].config.input.order.total").value(320))
                .andExpect(jsonPath("$.definition.nodes[1].position.x").value(250.0))
                .andExpect(jsonPath("$.definition.edges[1].sourceHandle").value("true"))
                .andExpect(jsonPath("$.description").value("Test workflow"));
    }

    @Test
    void savesIncompleteDraftsAndReportsWhatIsMissing() throws Exception {
        mvc.perform(post("/api/workflows").contentType(MediaType.APPLICATION_JSON)
                        .content(workflow("Draft", INCOMPLETE_DEFINITION)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.validation.valid").value(false))
                .andExpect(jsonPath("$.validation.issues[*].code").value(
                        org.hamcrest.Matchers.hasItems("MISSING_END", "EXIT_UNCONNECTED")));
    }

    @Test
    void listsWorkflowsNewestFirstWithTheirLastRun() throws Exception {
        long older = create("Older", ORDER_DEFINITION);
        create("Newer", INCOMPLETE_DEFINITION);
        mvc.perform(post("/api/workflows/{id}/runs", older)).andExpect(status().isCreated());

        mvc.perform(get("/api/workflows"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].name").value("Newer"))
                .andExpect(jsonPath("$[0].stepCount").value(1))
                .andExpect(jsonPath("$[0].lastRunStatus").doesNotExist())
                .andExpect(jsonPath("$[1].name").value("Older"))
                .andExpect(jsonPath("$[1].lastRunStatus").value("SUCCEEDED"));
    }

    @Test
    void updatesAndBumpsTheVersion() throws Exception {
        long id = create("Order routing", ORDER_DEFINITION);

        mvc.perform(put("/api/workflows/{id}", id).contentType(MediaType.APPLICATION_JSON)
                        .content(workflow("Renamed", INCOMPLETE_DEFINITION, 0)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Renamed"))
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.definition.nodes", hasSize(1)));
    }

    @Test
    void rejectsSavingOverANewerVersion() throws Exception {
        long id = create("Order routing", ORDER_DEFINITION);
        mvc.perform(put("/api/workflows/{id}", id).contentType(MediaType.APPLICATION_JSON)
                .content(workflow("First edit", ORDER_DEFINITION, 0))).andExpect(status().isOk());

        mvc.perform(put("/api/workflows/{id}", id).contentType(MediaType.APPLICATION_JSON)
                        .content(workflow("Stale edit", ORDER_DEFINITION, 0)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("changed since you opened it")));
    }

    @Test
    void deletesAWorkflowAndItsRuns() throws Exception {
        long id = create("Order routing", ORDER_DEFINITION);
        mvc.perform(post("/api/workflows/{id}/runs", id)).andExpect(status().isCreated());

        mvc.perform(delete("/api/workflows/{id}", id)).andExpect(status().isNoContent());

        mvc.perform(get("/api/workflows/{id}", id)).andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM workflow_runs", Long.class)).isZero();
    }

    @Test
    void unknownWorkflowIsNotFound() throws Exception {
        mvc.perform(get("/api/workflows/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Workflow 999 does not exist."));
        mvc.perform(get("/api/workflows/abc"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void validatesRequestFields() throws Exception {
        mvc.perform(post("/api/workflows").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \" \", \"definition\": {\"nodes\": [{\"id\": \"\", \"type\": \"START\"}], \"edges\": []}}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("Give the workflow a name."))
                .andExpect(jsonPath("$.fields['definition.nodes[0].id']").exists());
    }

    @Test
    void rejectsUnknownNodeTypesAndMalformedJson() throws Exception {
        mvc.perform(post("/api/workflows").contentType(MediaType.APPLICATION_JSON)
                        .content(workflow("Bad", "{\"nodes\": [{\"id\": \"a\", \"type\": \"EMAIL\"}], \"edges\": []}")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("The request body is not valid workflow JSON."));
        mvc.perform(post("/api/workflows").contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsOversizedDefinitions() throws Exception {
        String bigInput = "{\"nodes\": [{\"id\": \"s\", \"type\": \"START\", \"config\": {\"input\": {\"blob\": \""
                + "x".repeat(300_000) + "\"}}}], \"edges\": []}";

        mvc.perform(post("/api/workflows").contentType(MediaType.APPLICATION_JSON).content(workflow("Huge", bigInput)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.startsWith("Workflows can be up to 256 KB.")));
    }

    @Test
    void validatesAnUnsavedDefinition() throws Exception {
        mvc.perform(post("/api/workflows/validate").contentType(MediaType.APPLICATION_JSON).content(ORDER_DEFINITION))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true))
                .andExpect(jsonPath("$.errorCount").value(0));

        mvc.perform(post("/api/workflows/validate").contentType(MediaType.APPLICATION_JSON).content(INCOMPLETE_DEFINITION))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false))
                .andExpect(jsonPath("$.issues[?(@.code == 'EXIT_UNCONNECTED')].nodeId").value("start"));
    }
}
