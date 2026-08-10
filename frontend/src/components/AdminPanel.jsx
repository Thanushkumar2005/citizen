import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/AdminPanel.css";
import { supabase } from "../lib/Supabase.js";

function AdminPanel() {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [complaintsList, setComplaintsList] = useState([]);
  const [loadingComplaints, setLoadingComplaints] = useState(true);
  const [error, setError] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [filterStatus, setFilterStatus] = useState("Pending");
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
    if (!window.confirm("Mark this complaint as completed and remove it from the admin panel?")) {
      return;
    }
    await updateComplaintStatus(complaintId, "Completed");
  };

  const updateComplaintStatus = async (complaintId, status) => {
    setActionLoadingId(complaintId);
    setError("");
    setSuccessMessage("");

    const { error: updateError } = await supabase
      .from("complaints")
      .update({ status })
      .eq("id", complaintId);

    if (updateError) {
      setError(updateError.message || "Unable to update complaint status.");
    } else {
      setSuccessMessage(`Complaint marked as ${status}. User will see the update shortly.`);
      if (status === "Completed") {
        setComplaintsList((prev) => prev.filter((complaint) => complaint.id !== complaintId));
      } else {
        await loadComplaints();
      }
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

    const { error: deleteError } = await supabase
      .from("complaints")
      .delete()
      .eq("id", complaintId);

    if (deleteError) {
      setError(deleteError.message || "Unable to delete complaint.");
    } else {
      setSuccessMessage("Complaint deleted successfully.");
      await loadComplaints();
      setTimeout(() => setSuccessMessage(""), 4000);
    }

    setActionLoadingId(null);
  };

  const filteredComplaints = complaintsList.filter((complaint) => {
    const statusMatch =
      filterStatus === "All" || complaint.status === filterStatus;
    const districtMatch =
      filterDistrict === "" ||
      complaint.district?.toLowerCase().includes(filterDistrict.toLowerCase());
    const nameMatch =
      searchName === "" ||
      (complaint.name &&
        complaint.name.toLowerCase().includes(searchName.toLowerCase()));

    return statusMatch && districtMatch && nameMatch;
  });

  const pendingComplaints = complaintsList.filter(
    (c) => c.status === "Pending" || !c.status
  );

  const uniqueDistricts = [...new Set(complaintsList.map((c) => c.district).filter(Boolean))];
  const uniqueStatuses = [...new Set(complaintsList.map((c) => c.status).filter(Boolean))];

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
              <option value="Pending">Pending</option>
              <option value="All">All Statuses</option>
              {uniqueStatuses.map((status) => (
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
                  : "No complaints match your filters."}
              </p>
            ) : (
              <div className="admin-grid">
                {filteredComplaints.map((complaint) => (
                  <article key={complaint.id} className={`complaint-card ${complaint.status === "Completed" ? "completed" : ""}`}>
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
                      {complaint.status !== "Completed" && (
                        <button
                          type="button"
                          className="button-completed"
                          disabled={actionLoadingId === complaint.id}
                          onClick={() => confirmCompleteComplaint(complaint.id)}
                        >
                          {actionLoadingId === complaint.id ? "Updating..." : "Complete"}
                        </button>
                      )}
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
          </>
        )}
      </div>
    </section>
  );
}

export default AdminPanel;
