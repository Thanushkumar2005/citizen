import FeatureCard from "./FeatureCard";
import Services from "./Services";
import { Link } from "react-router-dom";
import { features } from "../data";
import logo from "../assets/citizen-logo.png";
import "./../styles/HeroSection.css";

function HeroSection() {
  return (
    <section className="hero">

      <div className="hero-header">

        <div className="hero-left">
          <img
            src={logo}
            alt="Tamil Nadu Citizen Report logo"
          />

          <div>
            <h3>தமிழ்நாடு அரசு</h3>
            <h1>TamilNadu Citizen Report</h1>
            <h3>தமிழ்நாடு - மக்கள் முறைப்பீடு பணியகம்</h3>
          </div>
        </div>

        <div className="hero-buttons">
          <Link to="/complaints" className="hero-btn primary-btn">
            Raise Complaint
          </Link>
          <Link to="/services" className="hero-btn">
            Services
          </Link>
        </div>

      </div>

      <Services />

      <div className="feature-grid">
        {features.map((item, index) => (
          <FeatureCard key={index} title={item} />
        ))}
      </div>
    </section>
  );
}

export default HeroSection;