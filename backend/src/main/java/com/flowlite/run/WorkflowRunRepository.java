package com.flowlite.run;

import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WorkflowRunRepository extends JpaRepository<WorkflowRun, Long> {

    List<WorkflowRun> findByWorkflowIdOrderByStartedAtDescIdDesc(Long workflowId, Limit limit);

    /** The newest run of each listed workflow, in one query. */
    @Query("""
            select r from WorkflowRun r
            where r.workflowId in :workflowIds
              and r.id = (select max(latest.id) from WorkflowRun latest where latest.workflowId = r.workflowId)
            """)
    List<WorkflowRun> findLatestForWorkflows(@Param("workflowIds") Collection<Long> workflowIds);
}
