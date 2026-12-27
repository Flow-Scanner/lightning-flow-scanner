import { describe, expect, it } from "@jest/globals";
import * as path from "path";

import * as core from "../src";

describe("MissingNullHandler ", () => {
  const example_uri = path.join(
    __dirname,
    "../../../example-flows/force-app/demo/Demo_No_Null_Check.flow-meta.xml"
  );
  const fixed_uri = path.join(
    __dirname,
    "../../../example-flows/force-app/testing/Missing_Null_Handler_Fixed.flow-meta.xml"
  );

  it("should return a result when no fault path is implemented", async () => {
    const flows = await core.parse([example_uri]);
    const ruleConfig = {
      ruleMode: "isolated",
      rules: {
        MissingNullHandler: {
          severity: "error",
        },
      },
    };
    const results: core.ScanResult[] = core.scan(flows, ruleConfig);
    expect(results[0].ruleResults[0].ruleName).toBe("MissingNullHandler");
    expect(results[0].ruleResults[0].occurs).toBe(true);
  });

  it("should return no result when null handlers are implemented", async () => {
    const flows = await core.parse([fixed_uri]);
    const ruleConfig = {
      ruleMode: "isolated",
      rules: {
        MissingNullHandler: {
          severity: "error",
        },
      },
    };
    const results: core.ScanResult[] = core.scan(flows, ruleConfig);
    expect(results[0].ruleResults[0].ruleName).toBe("MissingNullHandler");
    expect(results[0].ruleResults[0].occurs).toBe(false);
  });

  describe("Get Records with a single output assignment", () => {
    const singleAssignmentUri = path.join(
      __dirname,
      "../../../example-flows/force-app/testing/Get_All_Elements_Flow_IndividualVar.flow-meta.xml"
    );
    const ruleConfig = {
      ruleMode: "isolated",
      rules: { MissingNullHandler: { severity: "error" } },
    };

    const scanFlow = (decisions?: object) => {
      const flow = new core.Flow("Single_Assignment", {
        label: "Single_Assignment",
        processType: "AutoLaunchedFlow",
        start: { connector: { targetReference: "Get_Account" } },
        recordLookups: {
          name: "Get_Account",
          assignNullValuesIfNoRecordsFound: "true",
          connector: { targetReference: "Copy_Owner" },
          object: "Account",
          outputAssignments: { assignToReference: "OwnerId", field: "OwnerId" },
        },
        assignments: {
          name: "Copy_Owner",
          assignmentItems: {
            assignToReference: "NewOwnerId",
            operator: "Assign",
            value: { elementReference: "OwnerId" },
          },
        },
        ...(decisions ? { decisions } : {}),
      });
      return core.scan([new core.ParsedFlow("Single_Assignment", flow)], ruleConfig)[0].ruleResults[0];
    };

    it("should run without an error on a parsed flow", async () => {
      const flows = await core.parse([singleAssignmentUri]);
      const result = core.scan(flows, ruleConfig)[0].ruleResults[0];
      expect(result.errorMessage).toBeUndefined();
    });

    it("should return a result when the assigned variable is used without a null check", () => {
      const result = scanFlow();
      expect(result.errorMessage).toBeUndefined();
      expect(result.details.map((d) => d.name)).toEqual(["Get_Account"]);
    });

    it("should return no result when the assigned variable has a null check", () => {
      const result = scanFlow({
        name: "Owner_Found",
        rules: {
          name: "Yes",
          conditions: {
            leftValueReference: "OwnerId",
            operator: "IsNull",
            rightValue: { booleanValue: "false" },
          },
        },
      });
      expect(result.errorMessage).toBeUndefined();
      expect(result.occurs).toBe(false);
    });
  });
});
