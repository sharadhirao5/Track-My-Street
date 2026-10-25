
import Navbar from "../components/Navbar";
import "../styles/home.css";
import { Link, useNavigate } from "react-router-dom";
import heroImg from "../assets/hero-road.png";

import {
  FaCamera,
  FaMapMarkedAlt,
  FaRobot,
  FaClipboardList,
  FaArrowRight,
  FaShieldAlt,
  FaCity,
} from "react-icons/fa";

function Home() {
  const navigate = useNavigate();

  const isLoggedIn = () => {
    return Boolean(
      localStorage.getItem("token") &&
      localStorage.getItem("user")
    );
  };

  const handleReportClick = () => {
    navigate(isLoggedIn() ? "/report" : "/login");
  };

  const handleComplaintsClick = () => {
    navigate(isLoggedIn() ? "/complaints" : "/login");
  };

  const workflowSteps = [
    {
      number: "01",
      icon: <FaCamera />,
      title: "Report Road Damage",
      description:
        "Submit a photograph of a pothole, road crack, or damaged road through the citizen portal.",
    },
    {
      number: "02",
      icon: <FaRobot />,
      title: "AI-Based Detection",
      description:
        "Artificial Intelligence analyzes the uploaded image to assist in identifying road damage.",
    },
    {
      number: "03",
      icon: <FaMapMarkedAlt />,
      title: "GPS Location Mapping",
      description:
        "Location coordinates help authorities identify where the reported road issue occurred.",
    },
    {
      number: "04",
      icon: <FaClipboardList />,
      title: "Track Resolution",
      description:
        "Citizens can follow complaint status as authorities review and update reported issues.",
    },
  ];

  return (
    <>
      <Navbar />

      <main>
        {/* HERO SECTION */}
        <section className="hero">
          <div className="hero-left">
            <h1>
              Building Better Roads,
              <span> Together.</span>
            </h1>

            <p className="hero-description">
              A smarter way to report road damage, identify
              infrastructure issues using AI, and help authorities
              improve road safety through location-based reporting.
            </p>

            <div className="hero-buttons">
              <button
                type="button"
                className="btn-primary"
                onClick={handleReportClick}
              >
                Report Road Damage
                <FaArrowRight aria-hidden="true" />
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={handleComplaintsClick}
              >
                Track a Complaint
              </button>
            </div>
          </div>

          <div className="hero-right">
            <div className="hero-image-frame">
              <img
                src={heroImg}
                alt="Smart city road monitoring and infrastructure technology"
              />

              <div className="hero-image-caption">
                <span className="caption-icon">
                  <FaCity aria-hidden="true" />
                </span>

                <div>
                  <strong>Smarter Infrastructure</strong>
                  <span>Technology for safer roads</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PROJECT INTRODUCTION STRIP */}
        <section className="civic-intro">
          <div className="civic-intro-content">
            <span className="section-eyebrow">
              OUR APPROACH
            </span>

            <h2>
              From citizen reports to informed action.
            </h2>

            <p>
              Track My Street brings image-based road damage
              detection, location information, and complaint
              tracking together in one platform.
            </p>
          </div>
        </section>

        {/* INFORMATIONAL WORKFLOW */}
        <section className="workflow-section">
          <div className="workflow-heading">
            <span className="section-eyebrow">
              HOW THE PLATFORM WORKS
            </span>

            <h2>Four Steps. One Better Road Network.</h2>

            <p>
              A straightforward workflow connecting citizens,
              AI-assisted detection, and complaint management.
            </p>
          </div>

          <div className="features">
            {workflowSteps.map((step) => (
              <article className="card" key={step.number}>
                <div className="card-top">
                  <span className="workflow-number">
                    {step.number}
                  </span>

                  <div className="workflow-icon">
                    {step.icon}
                  </div>
                </div>

                <h3>{step.title}</h3>

                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* CALL TO ACTION */}
        <section className="home-cta">
          <div className="home-cta-content">
            <span className="section-eyebrow">
              MAKE YOUR REPORT COUNT
            </span>

            <h2>Notice a damaged road?</h2>

            <p>
              Help bring road issues to attention by submitting
              a report through Track My Street.
            </p>

            <button
              type="button"
              className="btn-cta"
              onClick={handleReportClick}
            >
              Get Started
              <FaArrowRight aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="footer">
        <div className="footer-main">
          <div className="footer-brand">
            <h2>Track My Street</h2>

            <p>
              AI-powered road damage detection and smart
              complaint management for better urban infrastructure.
            </p>
          </div>

          <div className="footer-navigation">
            <h3>Quick Links</h3>

            <div className="footer-links">
              <Link to="/">Home</Link>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p>
            © 2026 Track My Street. All Rights Reserved.
          </p>
        </div>
      </footer>
    </>
  );
}

export default Home;
