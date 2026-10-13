import assert from "node:assert/strict";
import test from "node:test";
import {
  getActiveComplaints,
  getCompletedComplaints,
  normalizeComplaintStatus,
  saveComplaintStatus,
} from "./complaintStatus.js";

test("completed complaints are excluded from active panel lists", () => {
  const complaints = [
    { id: "pending-1", status: "Pending" },
    { id: "completed-1", status: "Completed" },
    { id: "legacy-completed", status: " completed " },
  ];

  assert.deepEqual(
    getActiveComplaints(complaints).map((complaint) => complaint.id),
    ["pending-1"]
  );
  assert.equal(complaints.length, 3);
});

test("completed complaints remain available for the user's completed section", () => {
  const completed = { id: "completed-1", status: "Completed", admin_comment: "Work done." };
  const complaints = [
    { id: "pending-1", status: "Pending" },
    completed,
  ];

  assert.deepEqual(getCompletedComplaints(complaints), [completed]);
  assert.deepEqual(getActiveComplaints(complaints), [
    { id: "pending-1", status: "Pending" },
  ]);
});

test("missing status is treated as pending", () => {
  assert.equal(normalizeComplaintStatus(null), "Pending");
  assert.deepEqual(
    getActiveComplaints([{ id: "legacy", status: null }]).map(
      (complaint) => complaint.id
    ),
    ["legacy"]
  );
});

test("completing a complaint updates and retains its database row without deleting it", async () => {
  const row = { id: "complaint-1", status: "Pending" };
  const calls = { from: [], update: [], delete: 0 };
  const supabase = {
    from(table) {
      calls.from.push(table);
      return {
        update(values) {
          calls.update.push(values);
          return this;
        },
        eq(column, value) {
          assert.equal(column, "id");
          assert.equal(value, row.id);
          return this;
        },
        select(columns) {
          assert.equal(columns, "*");
          return this;
        },
        async maybeSingle() {
          Object.assign(row, calls.update[0]);
          return { data: { ...row }, error: null };
        },
        delete() {
          calls.delete += 1;
          return this;
        },
      };
    },
  };

  const { data, error } = await saveComplaintStatus(
    supabase,
    row.id,
    "Completed"
  );

  assert.equal(error, null);
  assert.deepEqual(data, { id: "complaint-1", status: "Completed" });
  assert.deepEqual(row, { id: "complaint-1", status: "Completed" });
  assert.deepEqual(calls.from, ["complaints"]);
  assert.deepEqual(calls.update, [{ status: "Completed" }]);
  assert.equal(calls.delete, 0);
});
