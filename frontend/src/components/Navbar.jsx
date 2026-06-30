import "./../styles/Navbar.css";
import logo from "./../assets/citizen-logo.png";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/Supabase.js";

function Navbar() {
  const [user, setUser] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  const fetchDisplayName = async (userId) => {
    let nameValue = "";
    let adminValue = false;

    try {
      const { data, error } = await supabase
        .from("users")
        .select("display_name, role, is_admin")
        .eq("id", userId)
        .single();

      if (!error && data) {
        if (data.display_name) {
          nameValue = data.display_name;
        }
        adminValue = data.role === "admin" || data.is_admin === true;
      }
    } catch (err) {
      console.warn("Could not fetch display name from database:", err);
    }

    const { data: { session } } = await supabase.auth.getSession();
    const currentUser = session?.user;
    if (currentUser) {
      if (!nameValue) {
        nameValue =
          currentUser.user_metadata?.name ||
          currentUser.user_metadata?.display_name ||
          currentUser.email?.split("@")[0];
      }
      if (!adminValue && currentUser.email) {
        adminValue = currentUser.email === "admin@example.com";
      }
    }

    setDisplayName(nameValue);
    setIsAdmin(adminValue);
  };

  useEffect(() => {
    // Get current session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        fetchDisplayName(currentUser.id);
      }
    });

    // Listen for auth changes (login/logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        fetchDisplayName(currentUser.id);
      } else {
        setDisplayName("");
        setIsAdmin(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);



  const handleLogout = async () => {
    await supabase.auth.signOut();
    setDropdownOpen(false);
    navigate("/signin");
  };


  return (
    <nav className="navbar">
      <div className="logo-section">
        <img src={logo} alt="logo" />
        <div>
          <h2>TamilNadu Citizen Report</h2>
          <span className="tn-text">தமிழ்நாடு அரசு</span>
        </div>
      </div>
      <ul className="nav-links">
        <li><Link to="/complaints">Complaints</Link></li>
        <li><Link to="/services">Services</Link></li>
        {isAdmin && (
          <li className="admin-link">
            <Link to="/admin">Admin</Link>
          </li>
        )}

        {user ? (
          <li className="user-menu" ref={dropdownRef}>
            <button
              className="user-btn"
              onClick={() => setDropdownOpen((prev) => !prev)}
            >
              👤 {displayName} ▾
            </button>
            {dropdownOpen && (
              <div className="dropdown">
                <span className="dropdown-email">{user.email}</span>
                <hr />
                <button onClick={handleLogout}> Logout</button>
              </div>
            )}
          </li>
        ) : (
          <li className="signin">
            <Link to="/signin">Sign In</Link>
          </li>
        )}
      </ul>
    </nav>
  );
}

export default Navbar;