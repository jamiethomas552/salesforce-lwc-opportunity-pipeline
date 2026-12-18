/**
 * Apex controller for the opportunityPipeline Lightning Web Component.
 *
 * - Read-only and cacheable, so the LWC can use @wire and Lightning Data Service caching.
 * - Runs every query in user mode: the component never shows records or fields
 *   the running user cannot see.
 * - Stage order comes from the org's OpportunityStage setup, not hard-coded values.
 */
public with sharing class OpportunityPipelineController {
    public static final Integer MAX_ROWS = 50;

    public class StageSummary {
        @AuraEnabled
        public String stage;
        @AuraEnabled
        public Integer recordCount;
        @AuraEnabled
        public Decimal totalAmount;
        @AuraEnabled
        public Integer sortOrder;
    }

    @AuraEnabled(cacheable=true)
    public static List<StageSummary> getPipelineSummary(Boolean myOpportunitiesOnly) {
        try {
            Map<String, Object> binds = new Map<String, Object>{ 'ownerId' => UserInfo.getUserId() };
            String soql =
                'SELECT StageName stage, COUNT(Id) recordCount, SUM(Amount) totalAmount ' +
                'FROM Opportunity WHERE IsClosed = false' +
                (myOpportunitiesOnly == true ? ' AND OwnerId = :ownerId' : '') +
                ' GROUP BY StageName';

            Map<String, Integer> order = stageOrder();
            List<StageSummary> summaries = new List<StageSummary>();
            for (
                AggregateResult row : (List<AggregateResult>) Database.queryWithBinds(
                    soql,
                    binds,
                    AccessLevel.USER_MODE
                )
            ) {
                StageSummary summary = new StageSummary();
                summary.stage = (String) row.get('stage');
                summary.recordCount = (Integer) row.get('recordCount');
                Decimal total = (Decimal) row.get('totalAmount');
                summary.totalAmount = total == null ? 0 : total;
                summary.sortOrder = order.containsKey(summary.stage) ? order.get(summary.stage) : 999;
                summaries.add(summary);
            }
            summaries.sort(new BySortOrder());
            return summaries;
        } catch (Exception e) {
            throw toAuraException(e);
        }
    }

    @AuraEnabled(cacheable=true)
    public static List<Opportunity> getOpportunitiesByStage(String stage, Boolean myOpportunitiesOnly) {
        if (String.isBlank(stage)) {
            throw new AuraHandledException('A stage is required.');
        }
        try {
            Map<String, Object> binds = new Map<String, Object>{
                'stage' => stage,
                'ownerId' => UserInfo.getUserId(),
                'maxRows' => MAX_ROWS
            };
            String soql =
                'SELECT Id, Name, Account.Name, Amount, CloseDate, Owner.Name ' +
                'FROM Opportunity WHERE IsClosed = false AND StageName = :stage' +
                (myOpportunitiesOnly == true ? ' AND OwnerId = :ownerId' : '') +
                ' ORDER BY CloseDate ASC NULLS LAST LIMIT :maxRows';
            return (List<Opportunity>) Database.queryWithBinds(soql, binds, AccessLevel.USER_MODE);
        } catch (Exception e) {
            throw toAuraException(e);
        }
    }

    private static Map<String, Integer> stageOrder() {
        Map<String, Integer> order = new Map<String, Integer>();
        for (OpportunityStage stage : [
            SELECT ApiName, SortOrder
            FROM OpportunityStage
            WHERE IsActive = TRUE
            WITH SYSTEM_MODE
        ]) {
            order.put(stage.ApiName, stage.SortOrder);
        }
        return order;
    }

    private static AuraHandledException toAuraException(Exception e) {
        AuraHandledException wrapped = new AuraHandledException(
            'Unable to load pipeline data: ' + e.getMessage()
        );
        wrapped.setMessage('Unable to load pipeline data: ' + e.getMessage());
        return wrapped;
    }

    private class BySortOrder implements System.Comparator<StageSummary> {
        public Integer compare(StageSummary left, StageSummary right) {
            return left.sortOrder - right.sortOrder;
        }
    }
}
