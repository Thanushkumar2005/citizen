import { Link } from "react-router-dom";
import "./../styles/Footer.css";

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-container">

        <div className="footer-section">
          <h3>TamilNadu Citizen Report</h3>
          <p>
            Empowering citizens to raise complaints,
            request services, and track public issues
            across Tamil Nadu.
          </p>
        </div>

        <div className="footer-section">
          <h3>Quick Links</h3>
          <ul>
            <li><Link to="/complaints">Complaints</Link></li>
            <li><Link to="/services">Services</Link></li>
            <li><a href="/#live-map">Live Map</a></li>
          </ul>
        </div>

        <div className="footer-section">
          <h3>Contact</h3>
          <p>Email: support@tncitizen.gov.in</p>
          <p>Phone: 1800-123-4567</p>
          <p>Chennai, Tamil Nadu</p>
        </div>

      </div>

      <div className="footer-bottom">
        © 2026 TamilNadu Citizen Report | Government of Tamil Nadu
      </div>
    </footer>
  );
}

export default Footer;