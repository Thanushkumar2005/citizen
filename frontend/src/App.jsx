import { Routes, Route, useLocation } from "react-router-dom";

import Navbar from "./components/Navbar";
import HeroSection from "./components/HeroSection";
import MapSection from "./components/MapSection";
import Footer from "./components/Footer";
import SignIn from "./components/Sign-in";
import SignUp from "./components/SignUp";
import Services from "./components/Services";
import Complaints from "./components/Complaints";
import AdminPanel from "./components/AdminPanel";

function Home() {
  return (
    <>
      <HeroSection />
      <MapSection />
      <Footer />
    </>
  );
}

function App() {
  const location = useLocation();

  return (
    <>
      {location.pathname !== "/signin" && location.pathname !== "/signup" && <Navbar />}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/complaints" element={<Complaints />} />
        <Route path="/services" element={<Services />} />
        <Route path="/admin" element={<AdminPanel />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
      </Routes>
    </>
  );
}

export default App;