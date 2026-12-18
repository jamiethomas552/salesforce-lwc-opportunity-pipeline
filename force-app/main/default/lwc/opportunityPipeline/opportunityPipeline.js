import { LightningElement, wire } from "lwc";
import getPipelineSummary from "@salesforce/apex/OpportunityPipelineController.getPipelineSummary";
import getOpportunitiesByStage from "@salesforce/apex/OpportunityPipelineController.getOpportunitiesByStage";

const COLUMNS = [
    {
        label: "Opportunity",
        fieldName: "recordUrl",
        type: "url",
        typeAttributes: { label: { fieldName: "Name" }, target: "_self" }
    },
    { label: "Account", fieldName: "accountName" },
    { label: "Amount", fieldName: "Amount", type: "currency" },
    { label: "Close Date", fieldName: "CloseDate", type: "date-local" },
    { label: "Owner", fieldName: "ownerName" }
];

export function reduceError(error) {
    if (!error) {
        return "";
    }
    if (Array.isArray(error.body)) {
        return error.body.map((e) => e.message).join(", ");
    }
    if (error.body && typeof error.body.message === "string") {
        return error.body.message;
    }
    return error.message || "Unknown error";
}

export default class OpportunityPipeline extends LightningElement {
    myOnly = false;
    summary = [];
    selectedStage;
    rows = [];
    columns = COLUMNS;
    errorMessage = "";
    isLoading = true;

    @wire(getPipelineSummary, { myOpportunitiesOnly: "$myOnly" })
    wiredSummary({ data, error }) {
        if (data) {
            this.summary = data;
            this.errorMessage = "";
            this.isLoading = false;
        } else if (error) {
            this.summary = [];
            this.errorMessage = reduceError(error);
            this.isLoading = false;
        }
    }

    get stages() {
        return this.summary.map((s) => ({
            ...s,
            isSelected: String(s.stage === this.selectedStage),
            cssClass: s.stage === this.selectedStage ? "stage-button selected" : "stage-button"
        }));
    }

    get hasStages() {
        return this.summary.length > 0;
    }

    get showEmptyState() {
        return !this.isLoading && !this.errorMessage && this.summary.length === 0;
    }

    get totalCount() {
        return this.summary.reduce((sum, s) => sum + s.recordCount, 0);
    }

    get totalAmount() {
        return this.summary.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
    }

    handleScopeChange(event) {
        this.myOnly = event.target.checked;
        this.isLoading = true;
        this.selectedStage = undefined;
        this.rows = [];
    }

    async handleStageClick(event) {
        const stage = event.currentTarget.dataset.stage;
        this.selectedStage = stage;
        try {
            const records = await getOpportunitiesByStage({ stage, myOpportunitiesOnly: this.myOnly });
            this.rows = records.map((r) => ({
                ...r,
                recordUrl: `/lightning/r/Opportunity/${r.Id}/view`,
                accountName: r.Account ? r.Account.Name : "",
                ownerName: r.Owner ? r.Owner.Name : ""
            }));
            this.errorMessage = "";
        } catch (error) {
            this.rows = [];
            this.errorMessage = reduceError(error);
        }
    }
}
