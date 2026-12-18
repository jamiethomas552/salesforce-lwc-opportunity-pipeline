import { createElement } from "lwc";
import OpportunityPipeline, { reduceError } from "c/opportunityPipeline";
import getPipelineSummary from "@salesforce/apex/OpportunityPipelineController.getPipelineSummary";
import getOpportunitiesByStage from "@salesforce/apex/OpportunityPipelineController.getOpportunitiesByStage";

jest.mock(
    "@salesforce/apex/OpportunityPipelineController.getPipelineSummary",
    () => {
        const { createApexTestWireAdapter } = require("@salesforce/sfdx-lwc-jest");
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);

jest.mock(
    "@salesforce/apex/OpportunityPipelineController.getOpportunitiesByStage",
    () => ({ default: jest.fn() }),
    { virtual: true }
);

const SUMMARY = [
    { stage: "Prospecting", recordCount: 3, totalAmount: 3000, sortOrder: 1 },
    { stage: "Negotiation", recordCount: 1, totalAmount: 5000, sortOrder: 6 }
];

const ROWS = [
    {
        Id: "006000000000001AAA",
        Name: "Synthetic Deal",
        Amount: 1000,
        CloseDate: "2027-01-31",
        Account: { Name: "Example Co" },
        Owner: { Name: "Test User" }
    }
];

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function mount() {
    const element = createElement("c-opportunity-pipeline", { is: OpportunityPipeline });
    document.body.appendChild(element);
    return element;
}

describe("c-opportunity-pipeline", () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it("renders one button per stage and the totals", async () => {
        const element = mount();
        getPipelineSummary.emit(SUMMARY);
        await flush();

        const buttons = element.shadowRoot.querySelectorAll("button.stage-button");
        expect(buttons).toHaveLength(2);
        expect(buttons[0].dataset.stage).toBe("Prospecting");
        const totals = element.shadowRoot.querySelector('[data-id="totals"]');
        expect(totals.textContent).toContain("4 open opportunities");
    });

    it("shows the empty state when there is no open pipeline", async () => {
        const element = mount();
        getPipelineSummary.emit([]);
        await flush();

        expect(element.shadowRoot.querySelector('[data-id="empty"]')).not.toBeNull();
    });

    it("shows a readable error when the wire fails", async () => {
        const element = mount();
        getPipelineSummary.error({ message: "Unable to load pipeline data: no access" });
        await flush();

        const error = element.shadowRoot.querySelector('[data-id="error"]');
        expect(error.textContent).toContain("no access");
    });

    it("loads opportunities for a clicked stage", async () => {
        getOpportunitiesByStage.mockResolvedValue(ROWS);
        const element = mount();
        getPipelineSummary.emit(SUMMARY);
        await flush();

        element.shadowRoot.querySelector('button[data-stage="Prospecting"]').click();
        await flush();

        expect(getOpportunitiesByStage).toHaveBeenCalledWith({
            stage: "Prospecting",
            myOpportunitiesOnly: false
        });
        const table = element.shadowRoot.querySelector('[data-id="detail-table"]');
        expect(table.data[0].accountName).toBe("Example Co");
        expect(table.data[0].recordUrl).toBe("/lightning/r/Opportunity/006000000000001AAA/view");
    });

    it("shows an error if the drill-down call fails", async () => {
        getOpportunitiesByStage.mockRejectedValue({ body: { message: "Stage query failed" } });
        const element = mount();
        getPipelineSummary.emit(SUMMARY);
        await flush();

        element.shadowRoot.querySelector('button[data-stage="Negotiation"]').click();
        await flush();

        expect(element.shadowRoot.querySelector('[data-id="error"]').textContent).toContain(
            "Stage query failed"
        );
    });

    it("re-queries with the new scope when the toggle changes", async () => {
        const element = mount();
        getPipelineSummary.emit(SUMMARY);
        await flush();

        const toggle = element.shadowRoot.querySelector('[data-id="scope-toggle"]');
        toggle.checked = true;
        toggle.dispatchEvent(new CustomEvent("change"));
        await flush();

        expect(getPipelineSummary.getLastConfig()).toEqual({ myOpportunitiesOnly: true });
    });
});

describe("reduceError", () => {
    it("handles the common error shapes", () => {
        expect(reduceError(undefined)).toBe("");
        expect(reduceError({ body: [{ message: "a" }, { message: "b" }] })).toBe("a, b");
        expect(reduceError({ body: { message: "c" } })).toBe("c");
        expect(reduceError({ message: "d" })).toBe("d");
        expect(reduceError({})).toBe("Unknown error");
    });
});
