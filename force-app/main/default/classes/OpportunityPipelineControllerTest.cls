@IsTest
private class OpportunityPipelineControllerTest {
    @TestSetup
    static void makeData() {
        Account customer = new Account(Name = 'Pipeline Test Account');
        insert customer;

        List<OpportunityStage> openStages = [
            SELECT ApiName
            FROM OpportunityStage
            WHERE IsActive = TRUE AND IsClosed = FALSE
            ORDER BY SortOrder
            LIMIT 2
        ];
        List<Opportunity> opportunities = new List<Opportunity>();
        for (Integer i = 0; i < 3; i++) {
            opportunities.add(
                new Opportunity(
                    Name = 'Early ' + i,
                    AccountId = customer.Id,
                    StageName = openStages[0].ApiName,
                    CloseDate = Date.today().addDays(30 + i),
                    Amount = 1000
                )
            );
        }
        opportunities.add(
            new Opportunity(
                Name = 'Later',
                AccountId = customer.Id,
                StageName = openStages[1].ApiName,
                CloseDate = Date.today().addDays(10),
                Amount = 5000
            )
        );
        insert opportunities;
    }

    @IsTest
    static void summaryGroupsOpenOpportunitiesInStageOrder() {
        List<OpportunityPipelineController.StageSummary> summary = OpportunityPipelineController.getPipelineSummary(
            false
        );

        Assert.areEqual(2, summary.size());
        Assert.areEqual(3, summary[0].recordCount);
        Assert.areEqual(3000, summary[0].totalAmount);
        Assert.areEqual(5000, summary[1].totalAmount);
        Assert.isTrue(summary[0].sortOrder < summary[1].sortOrder);
    }

    @IsTest
    static void myOpportunitiesFilterUsesRunningUser() {
        List<OpportunityPipelineController.StageSummary> summary = OpportunityPipelineController.getPipelineSummary(
            true
        );
        Integer total = 0;
        for (OpportunityPipelineController.StageSummary row : summary) {
            total += row.recordCount;
        }
        Assert.areEqual(4, total, 'Test user owns all four opportunities');
    }

    @IsTest
    static void listByStageIsOrderedByCloseDate() {
        String stage = [SELECT StageName FROM Opportunity WHERE Name = 'Early 0'].StageName;
        List<Opportunity> rows = OpportunityPipelineController.getOpportunitiesByStage(stage, false);

        Assert.areEqual(3, rows.size());
        Assert.areEqual('Early 0', rows[0].Name);
        Assert.areEqual('Pipeline Test Account', rows[0].Account.Name);
    }

    @IsTest
    static void blankStageIsRejected() {
        try {
            OpportunityPipelineController.getOpportunitiesByStage('', false);
            Assert.fail('Expected an AuraHandledException');
        } catch (AuraHandledException e) {
            Assert.isTrue(e.getMessage().contains('stage'));
        }
    }

    @IsTest
    static void userWithoutAccessSeesNothing() {
        Profile minimum = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce' LIMIT 1];
        User restricted = new User(
            Alias = 'nopipe',
            Email = 'no.pipeline@example.com',
            EmailEncodingKey = 'UTF-8',
            LastName = 'Restricted',
            LanguageLocaleKey = 'en_US',
            LocaleSidKey = 'en_US',
            ProfileId = minimum.Id,
            TimeZoneSidKey = 'America/New_York',
            Username = 'no.pipeline.' + System.currentTimeMillis() + '@example.com'
        );
        insert restricted;

        System.runAs(restricted) {
            try {
                OpportunityPipelineController.getPipelineSummary(false);
                Assert.fail('User mode query should fail without Opportunity access');
            } catch (AuraHandledException e) {
                Assert.isNotNull(e.getMessage());
            }
        }
    }
}
