import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../styles/Sign-in.css";
import logo from "../assets/citizen-logo.png";
import bgleft from "../assets/img1.png";
import { supabase } from "../lib/Supabase.js"

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    navigate("/"); // change this to wherever signed-in users should land
  };

  return (
    <div className="signin-page">
      <div className="signin-container">
        <Link to="/">
          <img className="signin-logo" src={logo} alt="Tamil Nadu Citizen Report logo" />
        </Link>
        <h2>Sign In</h2>
        <form className="signin-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Email</label>
          <input
            type="email"
            id="email"
            name="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label htmlFor="password">Password</label>
          <input
            type="password"
            id="password"
            name="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className="signin-error">{error}</p>}
          <button type="submit" disabled={loading}>
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>
        <div className="signin-footer">
          <p>
            Don't have an account? <Link to="/signup">Sign up</Link>
          </p>
        </div>
      </div>
      <div className="signin-left">
        <img src={bgleft} alt="Tamil Nadu background" />
      </div>
    </div>
  );
}
export default SignIn;