import assert from "node:assert/strict";
import test from "node:test";
import { toolUseRows } from "../src/lib/tools.js";

test("tool trace rows show each recorded call with its service and arguments", () => {
  assert.deepEqual(
    toolUseRows([
      { tool: "getCampusWeather", service: "feedback", args: { schoolId: "uw-tacoma" } },
      { tool: "createMaintenanceTicket", service: "workflow", args: { reason: "Fix the leak." } },
    ]),
    [
      { tool: "getCampusWeather", service: "feedback", args: '{"schoolId":"uw-tacoma"}' },
      { tool: "createMaintenanceTicket", service: "workflow", args: '{"reason":"Fix the leak."}' },
    ],
  );
});

test("tool trace rows never invent calls for missing or malformed traces", () => {
  for (const missing of [undefined, null, "getFeedbackStats", {}, []]) assert.deepEqual(toolUseRows(missing), []);
  assert.deepEqual(toolUseRows([null, { service: "feedback" }, { tool: "" }, { tool: "getFeedbackStats" }]), [
    { tool: "getFeedbackStats", service: "", args: "{}" },
  ]);
  assert.deepEqual(toolUseRows([{ tool: "x", service: 5, args: "text" }]), [{ tool: "x", service: "", args: "{}" }]);
});
