# Salesforce LWC Opportunity Pipeline

A Lightning Web Component that shows open pipeline by stage (count and amount) with drill-down to the opportunities in each stage, backed by a secure, cacheable Apex controller.

> **Portfolio project.** Written from scratch. It contains no employer or client code or data. All sample data is synthetic.

## Business problem

Sales managers want a quick "where is the pipeline sitting?" view on their Home page or Account page, without opening a report. It has to respect record visibility and work for both "my deals" and "team deals".

## What it does

- Stage cards in the org's own stage order (read from `OpportunityStage`, not hard-coded).
- Total open count and amount.
- "My opportunities only" toggle.
- Click a stage to see up to 50 opportunities in a `lightning-datatable`, ordered by close date, with links to the records.
- Readable error and empty states.

```
┌ Open Pipeline by Stage ─────────────── [My opportunities only ○] ┐
│ 4 open opportunities · $8,000                                    │
│ ┌──────────────┐ ┌──────────────┐                                │
│ │ Prospecting  │ │ Negotiation  │                                │
│ │ 3            │ │ 1            │                                │
│ │ $3,000       │ │ $5,000       │                                │
│ └──────────────┘ └──────────────┘                                │
│ Prospecting                                                      │
│ Opportunity      Account      Amount   Close Date   Owner        │
└──────────────────────────────────────────────────────────────────┘
```

## Architecture

```mermaid
flowchart LR
    LWC[opportunityPipeline LWC] -->|@wire, cacheable| S[getPipelineSummary]
    LWC -->|imperative on click| L[getOpportunitiesByStage]
    S -->|aggregate SOQL, USER_MODE| O[(Opportunity)]
    S --> ST[(OpportunityStage)]
    L -->|SOQL with binds, USER_MODE| O
```

## Tech stack

Lightning Web Components · Apex (`@AuraEnabled(cacheable=true)`) · `Database.queryWithBinds` · SLDS · Jest (`@salesforce/sfdx-lwc-jest`) · Salesforce DX · GitHub Actions

## Setup

```bash
git clone https://github.com/jamiethomas552/salesforce-lwc-opportunity-pipeline.git
cd salesforce-lwc-opportunity-pipeline
npm install
npm run test:unit          # LWC Jest tests, no org needed

sf org create scratch --definition-file config/project-scratch-def.json --alias pipeline --set-default
sf project deploy start
sf apex run test --test-level RunLocalTests --code-coverage --result-format human --wait 10
```

Then add **Open Pipeline by Stage** to a Home, App or Record page in Lightning App Builder.

## Tests

**Jest (runs in CI on every push):** 7 tests covering rendering, totals, empty state, wire error, drill-down success and failure, toggle re-query, and error-shape handling. Current result: 7/7 passing, 100% line coverage of the component JavaScript.

**Apex (`OpportunityPipelineControllerTest`):** stage grouping and ordering, "my opportunities" filter, drill-down ordering, blank-stage validation, and a Minimum Access user who must be refused by the user-mode query.

## Security considerations

- Every query runs in **user mode**, so sharing, object and field permissions apply.
- Dynamic SOQL uses **bind variables** only (`Database.queryWithBinds`), never string concatenation of user input.
- Errors are wrapped in `AuraHandledException` with a readable message.

## Limitations and next steps

- Add a record-page mode that filters by the current Account (`@api recordId`).
- Add a weighted-amount view using Probability.
- Replace the stage grid with a chart for large stage lists.

## License

MIT, see [LICENSE](LICENSE).
