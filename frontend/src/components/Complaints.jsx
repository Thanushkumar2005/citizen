import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../styles/Complaints.css";
import { supabase } from "../lib/Supabase.js";

function Complaints() {
  const location = useLocation();
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const [pendingComplaint, setPendingComplaint] = useState(null);


  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [district, setDistrict] = useState("");
  const [details, setDetails] = useState("");
  const [file, setFile] = useState(null);

  
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [complaintsList, setComplaintsList] = useState([]);
  const [loadingComplaints, setLoadingComplaints] = useState(true);

 //AUTHENTICATION
  useEffect(() => {
    let active = true;
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (active) {
        if (!session) {
          navigate("/signin");
        } else {
          setUser(session.user);
          setLoadingUser(false);
        }
      }
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        if (!session) {
          navigate("/signin");
        } else {
          setUser(session.user);
          setLoadingUser(false);
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  // Load pending complaint details
  useEffect(() => {
    if (location.state) {
      setPendingComplaint(location.state);
      localStorage.setItem(
        "pendingComplaint",
        JSON.stringify(location.state)
      );
    } else {
      const stored = localStorage.getItem("pendingComplaint");
      if (stored) {
        setPendingComplaint(JSON.parse(stored));
      }
    }
  }, [location.state]);

  // Prefill form from pending complaint
  useEffect(() => {
    if (pendingComplaint) {
      if (pendingComplaint.area) setArea(pendingComplaint.area);
      if (pendingComplaint.district) setDistrict(pendingComplaint.district);
    }
  }, [pendingComplaint]);

  // Prefill user's display name if available and keep complaints refreshed
  useEffect(() => {
    if (!user) return;

    const displayName = user.user_metadata?.name || user.user_metadata?.display_name || "";
    if (displayName) setName(displayName);
    fetchComplaints(user.id);

    const channel = supabase.channel("complaints-user-channel");

    channel
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "complaints",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchComplaints(user.id);
        }
      )
      .subscribe();

    const refreshInterval = setInterval(() => {
      fetchComplaints(user.id);
    }, 10000);

    return () => {
      clearInterval(refreshInterval);
      supabase.removeChannel(channel);
    };
  }, [user]);

  const fetchComplaints = async (userId) => {
    try {
      setLoadingComplaints(true);
      const { data, error } = await supabase
        .from("complaints")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setComplaintsList(data || []);
    } catch (err) {
      console.error("Error fetching complaints:", err);
    } finally {
      setLoadingComplaints(false);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const formatComplaintStatus = (status) => {
    return status === "Completed" ? "Cleared" : status || "Pending";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;

    setSubmitting(true);
    setSubmitError("");
    setSubmitSuccess("");

    try {
      // Programmatically ensure the complaints storage bucket exists
      try {
        await supabase.storage.createBucket("complaints", { public: true });
      } catch (bucketErr) {
        console.warn("Storage bucket check/create info:", bucketErr);
      }

      let fileUrl = null;
      if (file) {
        const fileExt = file.name.split(".").pop();
        const fileName = `${user.id}/${Date.now()}.${fileExt}`;
        const filePath = `documents/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("complaints")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: true,
          });

        if (uploadError) {
          if (
            uploadError.message?.toLowerCase().includes("bucket not found") || 
            uploadError.message?.toLowerCase().includes("does not exist") ||
            uploadError.status === 404
          ) {
            throw new Error("Storage bucket 'complaints' not found. Please create a public storage bucket named 'complaints' in your Supabase dashboard.");
          }
          throw uploadError;
        }

        const { data: urlData } = supabase.storage
          .from("complaints")
          .getPublicUrl(filePath);

        fileUrl = urlData?.publicUrl;
      }

      const { error: insertError } = await supabase
        .from("complaints")
        .insert({
          user_id: user.id,
          name,
          mobile,
          address,
          area,
          district,
          details,
          latitude: pendingComplaint?.latitude || null,
          longitude: pendingComplaint?.longitude || null,
          file_url: fileUrl,
          status: "Pending"
        });

      if (insertError) throw insertError;

      setSubmitSuccess("Your complaint has been submitted successfully!");
      
      // Clear specific form inputs
      setDetails("");
      setFile(null);
      const fileInput = document.getElementById("fileUpload");
      if (fileInput) fileInput.value = "";

      // Clear pending complaint
      setPendingComplaint(null);
      localStorage.removeItem("pendingComplaint");

      // Refresh complaints list
      fetchComplaints(user.id);
    } catch (err) {
      console.error("Submission error:", err);
      setSubmitError(err.message || "Failed to submit complaint. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingUser) {
    return (
      <div className="complaints-loading">
        <div className="spinner"></div>
        <p>Verifying session...</p>
      </div>
    );
  }

  return (
    <section className="complaints-page">
      <div className="complaints-container">
        <div className="complaints-card">
          <h2>Submit a Complaint</h2>
          <p>Please provide your details and upload any supporting documents.</p>

          <form className="complaints-form" onSubmit={handleSubmit}>
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              name="name"
              type="text"
              placeholder="Your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <label htmlFor="mobile">Mobile Number</label>
            <input
              id="mobile"
              name="mobile"
              type="tel"
              placeholder="Mobile number"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              required
            />

            <label htmlFor="address">Address</label>
            <textarea
              id="address"
              name="address"
              rows="3"
              placeholder="Enter your address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="area">Area</label>
                <input
                  id="area"
                  name="area"
                  type="text"
                  placeholder="Enter Your Area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="District">District</label>
                <input
                  id="District"
                  name="District"
                  type="text"
                  placeholder="Enter your District"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  required
                />
              </div>
            </div>

            <label htmlFor="details">Complaint Details</label>
            <textarea
              id="details"
              name="details"
              rows="5"
              placeholder="Describe the issue in detail"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              required
            />

            <label htmlFor="fileUpload" className="file-upload-label">
              Upload supporting document
            </label>
            <input
              id="fileUpload"
              name="fileUpload"
              type="file"
              onChange={handleFileChange}
            />

            {submitError && <p className="complaint-error">{submitError}</p>}
            {submitSuccess && <p className="complaint-success">{submitSuccess}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Complaint"}
            </button>
          </form>
        </div>

        {/* Previous Complaints Dashboard */}
        <div className="complaints-list-section">
          <div className="complaints-list-header">
          <h2>Your Submitted Complaints</h2>
          <button
            type="button"
            className="refresh-button"
            onClick={() => user && fetchComplaints(user.id)}
            disabled={loadingComplaints}
          >
            Refresh
          </button>
        </div>
        {loadingComplaints ? (
            <p className="loading-text">Loading your complaints...</p>
          ) : complaintsList.length === 0 ? (
            <div className="empty-complaints">
              <p>You have not submitted any complaints yet.</p>
              <p className="subtext">Use the Live GIS Map on the home page to select a location and file a complaint.</p>
            </div>
          ) : (
            <div className="complaints-grid">
              {complaintsList.map((complaint) => (
                <div key={complaint.id} className="complaint-item-card">
                  <div className="card-header">
                    <span className="date">
                      {new Date(complaint.created_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                    <span className={`status-badge ${complaint.status?.toLowerCase().replace(/\s+/g, "-") || "pending"}`}>
                      {formatComplaintStatus(complaint.status)}
                    </span>
                  </div>
                  <div className="card-body">
                    <h4>{complaint.district} - {complaint.area}</h4>
                    <p className="details-text">{complaint.details}</p>
                    {complaint.latitude && complaint.longitude && (
                      <div className="coordinates-info">
                        📍 Lat: {complaint.latitude.toFixed(4)}, Lng: {complaint.longitude.toFixed(4)}
                      </div>
                    )}
                    {complaint.file_url && (
                      <a href={complaint.file_url} target="_blank" rel="noopener noreferrer" className="doc-link">
                        📄 View Attached Document
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default Complaints;
