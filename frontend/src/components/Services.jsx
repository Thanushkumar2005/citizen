import React from "react";
import { Link } from "react-router-dom";
import "../styles/Services.css";

const servicesData = [
  {
    id: 1,
    title: "Income Certificate",
    description:
      "Quickly apply for an income certificate.",
    link: "https://www.incometax.gov.in/iec/foportal/",
  },
  {
    id: 2,
    title: "Birth Certificate",
    description:
      "Quickly download the Birth & Death Certificate in this portal",
    link: "https://www.crstn.org/birth_death_tn/BCert",
  },
  {
    id: 3,
    title: "Download e-Patta & Chitta",
    description:
      "Application for Patta transfer can be filed at any Common Service Centres (CSCs) across the state.",
    link: "https://eservices.tn.gov.in/eservicesnew/index.html",
  },
];

export default function Services() {
  return (
    <section className="services-page">
      <div className="services-intro">
        <p className="subtitle">tamilnadu citizen services</p>

        <h2>Services</h2>

        <p className="intro-text">
          இந்த வலைதளத்தினைப் பயன்படுத்தி வருமான சான்றிதழ், பிறந்த சான்றிதழ்கள் பெறலாம் மற்றும் நகராட்சியின் உதவியை விரைவாக கேட்கலாம்.
        </p>
      </div>

      <div className="services-grid">
        {servicesData.map((service) =>
          service.link ? (
            <a
              key={service.id}
              href={service.link}
              target="_blank"
              rel="noopener noreferrer"
              className="service-link"
            >
              <article className="service-card">
                <h3>{service.title}</h3>
                <p>{service.description}</p>
              </article>
            </a>
          ) : (
            <Link
              key={service.id}
              to={service.path}
              className="service-link"
            >
              <article className="service-card">
                <h3>{service.title}</h3>
                <p>{service.description}</p>
              </article>
            </Link>
          )
        )}
      </div>
    </section>
  );
}