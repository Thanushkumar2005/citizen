export function normalizeComplaintStatus(status) {
  if (!status || typeof status !== "string") return "Pending";

  const normalizedStatus = status.trim().toLowerCase();

  if (normalizedStatus === "completed") return "Completed";
  if (normalizedStatus === "pending") return "Pending";

  return status.trim();
}

export function getActiveComplaints(complaints) {
  return complaints.filter(
    (complaint) => normalizeComplaintStatus(complaint.status) !== "Completed"
  );
}

export function getCompletedComplaints(complaints) {
  return complaints.filter(
    (complaint) => normalizeComplaintStatus(complaint.status) === "Completed"
  );
}

export function saveComplaintStatus(supabase, complaintId, status) {
  return supabase
    .from("complaints")
    .update({ status })
    .eq("id", complaintId)
    .select("*")
    .maybeSingle();
}
