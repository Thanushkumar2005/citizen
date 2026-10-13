import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/AdminPanel.css";
import { supabase } from "../lib/Supabase.js";
import {
  getActiveComplaints,
  normalizeComplaintStatus,
  saveComplaintStatus,
} from "../lib/complaintStatus.js";

function AdminPanel() {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [complaintsList, setComplaintsList] = useState([]);
  const [loadingComplaints, setLoadingComplaints] = useState(true);
  const [error, setError] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentLoadingId, setCommentLoadingId] = useState(null);
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterDistrict, setFilterDistrict] = useState("");
  const [searchName, setSearchName] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const checkAdmin = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;

      if (!session) {
        navigate("/signin");
        return;
      }

      setUser(session.user);
      const metadataRole = session.user.user_metadata?.role;
      const email = session.user.email;

      let admin = metadataRole === "admin";

      try {
        const { data: profile, error: profileError } = await supabase
          .from("users")
          .select("role,is_admin")
          .eq("id", session.user.id)
          .single();

        if (!profileError && profile) {
          admin = admin || profile.role === "admin" || profile.is_admin === true;
        }
      } catch (profileErr) {
        console.warn("Failed to load admin profile:", profileErr);
      }

      if (!admin && email) {
        admin = email === "admin@example.com";
      }

      setIsAdmin(admin);
      setLoadingUser(false);

      if (admin) {
        await loadComplaints();
      }
    };

    checkAdmin();

    const channel = supabase.channel("admin-complaints-channel");
    channel
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "complaints",
        },
        () => {
          loadComplaints();
        }
      )
      .subscribe();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session) {
        navigate("/signin");
      } else {
        setUser(session.user);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, [navigate]);

  const loadComplaints = async () => {
    setLoadingComplaints(true);
    setError("");

    const { data, error: fetchError } = await supabase
      .from("complaints")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message || "Unable to load complaints.");
      setComplaintsList([]);
    } else {
      setComplaintsList(data || []);
    }

    setLoadingComplaints(false);
  };

  const confirmCompleteComplaint = async (complaintId) => {
    if (!window.confirm("Mark this complaint as completed and remove it from the pending panel?")) {
      return;
    }

    await updateComplaintStatus(complaintId, "Completed");
  };

  const updateComplaintStatus = async (complaintId, status) => {
    setActionLoadingId(complaintId);
    setError("");
    setSuccessMessage("");

    const { data: updatedComplaint, error: updateError } =
      await saveComplaintStatus(supabase, complaintId, status);

    if (updateError || !updatedComplaint) {
      setError(updateError?.message || "Complaint was not updated. Check your permissions and try again.");
    } else {
      setSuccessMessage(
        status === "Completed"
          ? "Complaint marked as completed and cleared from the panels."
          : `Complaint marked as ${status}.`
      );
      setComplaintsList((prev) =>
        prev.map((complaint) =>
          complaint.id === complaintId ? { ...complaint, ...updatedComplaint } : complaint
        )
      );
      setTimeout(() => setSuccessMessage(""), 4000);
    }

    setActionLoadingId(null);
  };

  const deleteComplaint = async (complaintId) => {
    if (!window.confirm("Remove this complaint permanently?")) {
      return;
    }

    setActionLoadingId(complaintId);
    setError("");
    setSuccessMessage("");

    const { data: deletedComplaint, error: deleteError } = await supabase
      .from("complaints")
      .delete()
      .eq("id", complaintId)
      .select("id")
      .maybeSingle();

    if (deleteError || !deletedComplaint) {
      setError(deleteError?.message || "Complaint was not deleted. Check your permissions and try again.");
    } else {
      setSuccessMessage("Complaint deleted successfully.");
      setComplaintsList((prev) => prev.filter((complaint) => complaint.id !== complaintId));
      setTimeout(() => setSuccessMessage(""), 4000);
    }

    setActionLoadingId(null);
  };

  const sendCommentToUser = async (complaintId) => {
    const comment = (commentDrafts[complaintId] || "").trim();
    if (!comment) {
      setError("Enter a comment before sending it to the user.");
      return;
    }

    setCommentLoadingId(complaintId);
    setError("");
    setSuccessMessage("");

    const { data: updatedComplaint, error: updateError } = await supabase
      .from("complaints")
      .update({
        admin_comment: comment,
        admin_comment_updated_at: new Date().toISOString(),
      })
      .eq("id", complaintId)
      .select("*")
      .maybeSingle();

    if (updateError || !updatedComplaint) {
      setError(
        updateError?.message ||
          "No complaint row was updated. Verify your account has the admin role in Supabase app_metadata or uses admin@example.com, then confirm the admin update policy is installed."
      );
    } else {
      setComplaintsList((prev) =>
        prev.map((complaint) =>
          complaint.id === complaintId
            ? { ...complaint, ...updatedComplaint }
            : complaint
        )
      );
      setCommentDrafts((prev) => ({ ...prev, [complaintId]: "" }));
      setSuccessMessage("Your comment was sent to the user.");
      setTimeout(() => setSuccessMessage(""), 4000);
    }

    setCommentLoadingId(null);
  };

  const activeComplaints = getActiveComplaints(complaintsList);

  const filteredComplaints = activeComplaints.filter((complaint) => {
    const normalizedStatus = normalizeComplaintStatus(complaint.status);
    const statusMatch =
      filterStatus === "All" || normalizedStatus === filterStatus;
    const districtMatch =
      filterDistrict === "" ||
      complaint.district?.toLowerCase().includes(filterDistrict.toLowerCase());
    const nameMatch =
      searchName === "" ||
      (complaint.name &&
        complaint.name.toLowerCase().includes(searchName.toLowerCase()));

    return statusMatch && districtMatch && nameMatch;
  });

  const activeFilteredComplaints = filteredComplaints;

  const uniqueDistricts = [...new Set(activeComplaints.map((c) => c.district).filter(Boolean))];
  const uniqueStatuses = [
    ...new Set(
      activeComplaints
        .map((complaint) => normalizeComplaintStatus(complaint.status))
        .filter(Boolean)
    ),
  ];

  if (loadingUser) {
    return (
      <div className="admin-loading">
        <div className="spinner"></div>
        <p>Checking admin access...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <section className="admin-page unauthorized">
        <div className="admin-container">
          <h1>Access denied</h1>
          <p>You do not have permission to view the admin complaints panel.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <div className="admin-container">
        <div className="admin-header">
          <div>
            <h1>Admin Complaints Panel</h1>
            <p>Review every complaint submitted by users, including uploaded evidence.</p>
          </div>
          <button
            type="button"
            className="refresh-button"
            onClick={() => loadComplaints()}
            disabled={loadingComplaints}
          >
            Refresh
          </button>
        </div>

        <div className="admin-filters">
          <div className="filter-group">
            <label htmlFor="searchName">Search by Name</label>
            <input
              id="searchName"
              type="text"
              placeholder="Search complaints by name..."
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
              className="filter-input"
            />
          </div>

          <div className="filter-group">
            <label htmlFor="filterStatus">Status</label>
            <select
              id="filterStatus"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="filter-select"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              {uniqueStatuses
                .filter(
                  (status) =>
                    normalizeComplaintStatus(status) !== "Pending" &&
                    normalizeComplaintStatus(status) !== "Completed"
                )
                .map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="filterDistrict">District</label>
            <select
              id="filterDistrict"
              value={filterDistrict}
              onChange={(e) => setFilterDistrict(e.target.value)}
              className="filter-select"
            >
              <option value="">All Districts</option>
              {uniqueDistricts.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <div className="admin-error">{error}</div>}
        {successMessage && <div className="admin-success">{successMessage}</div>}

        {loadingComplaints ? (
          <div className="admin-loading">
            <div className="spinner"></div>
            <p>Loading complaints…</p>
          </div>
        ) : (
          <>
            {filteredComplaints.length === 0 ? (
              <p className="admin-empty">
                {complaintsList.length === 0
                  ? "No complaints have been submitted yet."
                  : activeComplaints.length === 0
                    ? "No active complaints. Completed complaints are kept in Supabase."
                    : "No complaints match your filters."}
              </p>
            ) : (
              <div className="admin-status-columns">
                <div className="status-panel">
                  <h2>Active Complaints</h2>
                  {activeFilteredComplaints.length === 0 ? (
                    <p className="panel-empty">No pending complaints.</p>
                  ) : (
                    <div className="admin-grid">
                      {activeFilteredComplaints.map((complaint) => (
                        <article key={complaint.id} className="complaint-card">
                          <div className="complaint-card-header">
                            <span className="complaint-status">{complaint.status || "Pending"}</span>
                            <span className="complaint-date">
                              {complaint.created_at
                                ? new Date(complaint.created_at).toLocaleString()
                                : "No date"}
                            </span>
                          </div>

                          <h2>{complaint.name || "Anonymous"}</h2>

                          <div className="complaint-meta">
                            <div>
                              <strong>Mobile:</strong> {complaint.mobile || "N/A"}
                            </div>
                            <div>
                              <strong>Address:</strong> {complaint.address || "N/A"}
                            </div>
                            <div>
                              <strong>Area:</strong> {complaint.area || "N/A"}
                            </div>
                            <div>
                              <strong>District:</strong> {complaint.district || "N/A"}
                            </div>
                            {complaint.latitude && complaint.longitude && (
                              <div>
                                <strong>Location:</strong> {complaint.latitude}, {complaint.longitude}
                              </div>
                            )}
                          </div>

                          <div className="complaint-details">
                            <strong>Complaint Details</strong>
                            <p>{complaint.details || "No details provided."}</p>
                          </div>

                          <div className="admin-comment-form">
                            <label htmlFor={`admin-comment-${complaint.id}`}>
                              Message to user
                            </label>
                            <textarea
                              id={`admin-comment-${complaint.id}`}
                              rows={3}
                              maxLength={2000}
                              value={commentDrafts[complaint.id] ?? ""}
                              onChange={(event) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [complaint.id]: event.target.value,
                                }))
                              }
                              placeholder="Write an update or request for this user..."
                            />
                            <button
                              type="button"
                              className="button-send-comment"
                              disabled={commentLoadingId === complaint.id}
                              onClick={() => sendCommentToUser(complaint.id)}
                            >
                              {commentLoadingId === complaint.id
                                ? "Sending..."
                                : "Send to user"}
                            </button>
                          </div>

                          {complaint.file_url && (
                            <div className="complaint-image-wrapper">
                              <a href={complaint.file_url} target="_blank" rel="noreferrer">
                                <img
                                  src={complaint.file_url}
                                  alt={`Evidence for complaint ${complaint.id}`}
                                  className="complaint-image"
                                />
                              </a>
                            </div>
                          )}

                          <div className="complaint-card-actions">
                            <button
                              type="button"
                              className="button-completed"
                              disabled={actionLoadingId === complaint.id}
                              onClick={() => confirmCompleteComplaint(complaint.id)}
                            >
                              {actionLoadingId === complaint.id ? "Updating..." : "Complete"}
                            </button>
                            <button
                              type="button"
                              className="button-delete"
                              disabled={actionLoadingId === complaint.id}
                              onClick={() => deleteComplaint(complaint.id)}
                            >
                              {actionLoadingId === complaint.id ? "Removing..." : "Delete"}
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default AdminPanel;
