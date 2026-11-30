import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { 
  Shield, 
  User, 
  Landmark, 
  Loader2, 
  ArrowRight, 
  Megaphone, 
  Menu, 
  X, 
  FileDown, 
  Layers, 
  HelpCircle, 
  PhoneCall, 
  Info, 
  Globe, 
  Wheat,
  Warehouse,
  Truck,
  Store,
  Fingerprint,
  PackageCheck,
  Building2,
  FilePlus,
  UserPlus,
  Search,
  Clock,
  Sparkles,
  CheckCircle2,
  MessageSquare,
  Eye,
  EyeOff
} from "lucide-react";
import BPLRegisterModal from "../components/BPLRegisterModal";
import BPLApplicationModal from "../components/BPLApplicationModal";
import DigitalWheatBackground from "../components/DigitalWheatBackground";
import ThemeToggle from "../components/ThemeToggle";
import ragiImage from "../finger_millet.jpg";

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackIcon?: React.ComponentType<{ className?: string }>;
}

function ImageWithFallback({
  src,
  alt,
  className = "",
  fallbackTitle,
  fallbackIcon: FallbackIcon,
}: ImageWithFallbackProps) {
  const [error, setError] = useState(false);

  if (error) {
    return (
      <div className={`w-full h-full bg-linear-to-br from-emerald-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-4 text-center select-none ${className}`}>
        {FallbackIcon ? (
          <FallbackIcon className="w-9 h-9 text-amber-400 mb-1.5 shrink-0" />
        ) : (
          <Wheat className="w-9 h-9 text-amber-400 mb-1.5 shrink-0" />
        )}
        <span className="text-xs font-bold text-amber-200 tracking-wide uppercase">{fallbackTitle || alt}</span>
        <span className="text-[10px] text-slate-400 mt-0.5">Government PDS Grain Supply</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setError(true)}
      referrerPolicy="no-referrer"
      loading="lazy"
    />
  );
}

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  role: "customer" | "officer" | "admin";
  onOpenRegister?: () => void;
}

function LoginModal({ isOpen, onClose, role, onOpenRegister }: LoginModalProps) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [bplCardNumber, setBplCardNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const resetForm = () => {
    setBplCardNumber("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setError("");
    setLoading(false);
  };

  // Explicitly reset form whenever modal opens or role changes
  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen, role]);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const credentials = role === "customer" 
      ? { bplCardNumber: bplCardNumber.trim(), email: bplCardNumber.trim(), password } 
      : { email: email.trim(), password };
    const result = await login(role, credentials);

    setLoading(false);
    if (!result.success) {
      setError(result.error || "Login failed");
    } else {
      resetForm();
      onClose();
      navigate(`/${role}`);
    }
  };

  const roleTitle = {
    customer: "Ration Card Holder (BPL)",
    officer: "Area Rationing Officer",
    admin: "Ministry Administrator",
  }[role];

  return (
    <div 
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="bg-blue-900 text-white p-6 relative">
          <button 
            type="button"
            onClick={handleClose} 
            className="absolute right-4 top-4 text-white/80 hover:text-white text-xl font-medium focus:outline-none cursor-pointer"
            aria-label="Close modal"
          >
            &times;
          </button>
          <div className="flex items-center gap-3">
            {role === "customer" && <User className="w-6 h-6 text-amber-400" />}
            {role === "officer" && <Landmark className="w-6 h-6 text-amber-400" />}
            {role === "admin" && <Shield className="w-6 h-6 text-amber-400" />}
            <h3 className="font-display text-lg font-semibold">{roleTitle} Login</h3>
          </div>
          <p className="text-xs text-blue-200 mt-1">National Public Distribution System Portal</p>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} autoComplete="off" className="p-6 space-y-4">
          {/* Hidden inputs to prevent aggressive browser autofill */}
          <input
            type="text"
            name="prevent_autofill_username"
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only opacity-0 h-0 w-0 absolute pointer-events-none"
            autoComplete="off"
          />
          <input
            type="password"
            name="prevent_autofill_password"
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only opacity-0 h-0 w-0 absolute pointer-events-none"
            autoComplete="new-password"
          />

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm font-medium">
              {error}
            </div>
          )}

          {role === "customer" ? (
            <div>
              <label htmlFor="customer_login_identifier" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                BPL Card Number / Email ID
              </label>
              <input
                id="customer_login_identifier"
                name="customer_login_identifier"
                type="text"
                value={bplCardNumber}
                onChange={(e) => setBplCardNumber(e.target.value)}
                placeholder="e.g. BPL293847581 or customer1@gmail.com"
                required
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-sm"
              />
            </div>
          ) : (
            <div>
              <label htmlFor={`${role}_login_email`} className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Official Email ID
              </label>
              <input
                id={`${role}_login_email`}
                name={`${role}_login_email`}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={role === "officer" ? "officer1@grain.gov.in" : "admin@grain.gov.in"}
                required
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor={`${role}_secret_password`} className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {role === "admin" ? "Secret Password" : "Password"}
            </label>
            <div className="relative">
              <input
                id={`${role}_secret_password`}
                name={`${role}_secret_password`}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="new-password"
                data-lpignore="true"
                data-1p-ignore="true"
                className="w-full pl-4 pr-11 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-1 focus:outline-none cursor-pointer"
                title={showPassword ? "Hide password" : "Show password"}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-blue-900 hover:bg-blue-850 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-all duration-150 disabled:opacity-75 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  Access Account
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          {role === "customer" && onOpenRegister && (
            <div className="text-center pt-3 border-t border-slate-100 mt-2">
              <p className="text-xs text-slate-500">
                New to the portal?{" "}
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenRegister();
                  }}
                  className="text-blue-900 hover:underline font-bold focus:outline-none cursor-pointer"
                >
                  Register Customer Account
                </button>
              </p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<"customer" | "officer" | "admin" | null>(null);
  const [showRegisterAccountModal, setShowRegisterAccountModal] = useState(false);
  const [showApplicationModal, setShowApplicationModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<"about" | "ration-card" | "download" | "stock" | "contact" | "help" | null>(null);
  
  // Card Search States
  const [cardSearchNumber, setCardSearchNumber] = useState("");
  const [searchedCard, setSearchedCard] = useState<any | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const [downloadLoading, setDownloadLoading] = useState(false);

  // Stock Explorer States
  const [selectedStockWarehouse, setSelectedStockWarehouse] = useState("karnataka");

  // Contact Support / Grievance States
  const [officersList, setOfficersList] = useState<any[]>([]);
  const [contactForm, setContactForm] = useState({
    name: "",
    cardNo: "",
    email: "",
    phone: "",
    officerId: "",
    category: "General Grievance",
    message: ""
  });
  const [submittingGrievance, setSubmittingGrievance] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [createdGrievance, setCreatedGrievance] = useState<any | null>(null);

  useEffect(() => {
    fetch("/api/public/officers")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setOfficersList(data);
        }
      })
      .catch(() => {});
  }, []);

  const stateWarehouses = [
    {
      id: "bihar",
      name: "Bihar (Patna Warehouse #4)",
      rice: 120000,
      riceMax: 130000,
      wheat: 95000,
      wheatMax: 110000,
      ragi: 40000,
      ragiMax: 50000,
      lastUpdate: "Today, 08:30 AM",
      status: "Optimal Capacity"
    },
    {
      id: "rajasthan",
      name: "Rajasthan (Jaipur Central Grain Silo)",
      rice: 85000,
      riceMax: 100000,
      wheat: 140000,
      wheatMax: 150000,
      ragi: 20000,
      ragiMax: 35000,
      lastUpdate: "Today, 09:15 AM",
      status: "Optimal Capacity"
    },
    {
      id: "karnataka",
      name: "Karnataka (Bengaluru Urban Godown)",
      rice: 150000,
      riceMax: 160000,
      wheat: 60000,
      wheatMax: 85000,
      ragi: 110000,
      ragiMax: 120000,
      lastUpdate: "Today, 07:45 AM",
      status: "Optimal Capacity"
    },
    {
      id: "maharashtra",
      name: "Maharashtra (Mumbai Port Warehouse)",
      rice: 130000,
      riceMax: 150000,
      wheat: 110000,
      wheatMax: 130000,
      ragi: 55000,
      ragiMax: 70000,
      lastUpdate: "Today, 10:00 AM",
      status: "Optimal Capacity"
    },
    {
      id: "up",
      name: "Uttar Pradesh (Lucknow Mega Silo)",
      rice: 210000,
      riceMax: 220000,
      wheat: 240000,
      wheatMax: 250000,
      ragi: 90000,
      ragiMax: 100000,
      lastUpdate: "Today, 06:12 AM",
      status: "Optimal Capacity"
    }
  ];

  const currentWarehouse = stateWarehouses.find(w => w.id === selectedStockWarehouse) || stateWarehouses[2];

  const faqs = [
    {
      q: "How do I link my Aadhaar with my ration card?",
      a: "Under the ONORC scheme, beneficiaries can visit any local Fair Price Shop (FPS) with their Aadhaar card and perform biometric authentication, or visit the District Rationing Office to link their Aadhaar card. This can also be done via our online portal under the Beneficiary Portal Settings."
    },
    {
      q: "What should I do if the biometric FPS device fails to scan my fingerprint?",
      a: "If biometric scan fails repeatedly, PDS rules authorize OTP verification via the cardholder's registered mobile number. If mobile linking is not done, iris scanners (where available) or manual supervisor authentication with a registered Aadhaar bypass is authorized to ensure no citizen is denied food grains."
    },
    {
      q: "How can I add or remove family members from my ration card?",
      a: "Go to your regional Area Ration Office with a birth certificate (for additions) or death certificate/marriage certificate (for deletions) along with the original ration card and respective Aadhaar cards. You can also file a dynamic request using the official PDS State Portal."
    },
    {
      q: "Can I receive food grains from a different state (ONORC scheme)?",
      a: "Yes! The One Nation One Ration Card (ONORC) scheme allows any active NFSA cardholder to purchase their allocated grain quota from any Fair Price Shop (FPS) across India through biometric fingerprint verification."
    }
  ];

  const handleRegisterSuccess = (bplCardNumber: string) => {
    setShowRegisterAccountModal(false);
    setShowApplicationModal(false);
    setSelectedRole("customer");
  };

  const handleCardSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = cardSearchNumber.trim();
    if (!query) {
      setDownloadError("Please enter a valid Application Ref Number (e.g. BPL-APP-...), Card Number, or Aadhaar.");
      return;
    }
    setDownloadLoading(true);
    setDownloadError("");
    setSearchedCard(null);

    try {
      const res = await fetch(`/api/bpl-applications/track?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok || !data.found) {
        setDownloadError(data.error || `No BPL Application or Card record found matching '${query}'.`);
      } else {
        setSearchedCard(data.application);
      }
    } catch (err: any) {
      setDownloadError("Failed to communicate with official server. Please try again.");
    } finally {
      setDownloadLoading(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.officerId) {
      alert("Please select your designated District Area Officer & Ward.");
      return;
    }

    setSubmittingGrievance(true);
    try {
      const res = await fetch("/api/public/grievances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citizenName: contactForm.name,
          rationCardNo: contactForm.cardNo,
          email: contactForm.email,
          phone: contactForm.phone,
          officerId: contactForm.officerId,
          category: contactForm.category,
          message: contactForm.message,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit grievance");
      }

      setCreatedGrievance(data.grievance);
      setContactSubmitted(true);
    } catch (err: any) {
      alert(err.message || "Something went wrong while submitting your grievance.");
    } finally {
      setSubmittingGrievance(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0f172a] text-slate-900 dark:text-[#f8fafc] flex flex-col font-sans transition-colors duration-200">
      {/* Navigation Bar */}
      <nav className="bg-white dark:bg-[#0f172a] border-b border-slate-200 dark:border-[#334155] sticky top-0 z-30 shadow-xs no-print transition-colors duration-200">
        <div className="w-full px-4 sm:px-6 lg:px-7">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Logo / Brand (Left) */}
            <div className="flex items-center gap-3 cursor-pointer shrink-0" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
              <div className="w-10 h-10 bg-amber-500 text-white rounded-xl flex items-center justify-center shadow-md border border-amber-400">
                <Wheat className="w-5 h-5 text-white animate-pulse" />
              </div>
              <div>
                <span className="font-display font-bold text-slate-900 dark:text-white text-sm sm:text-base leading-tight tracking-tight block">
                  Digital food grain distribution system
                </span>
                <span className="text-[10px] text-slate-500 dark:text-[#94a3b8] uppercase tracking-widest font-bold block">
                  Government of India Portal
                </span>
              </div>
            </div>

            {/* Desktop Nav Links (Centered) */}
            <div className="hidden lg:flex items-center justify-center gap-6 flex-1 px-4">
              <button
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-900 dark:hover:text-blue-400 transition-colors py-2 cursor-pointer"
              >
                Home
              </button>
              <button
                onClick={() => setActiveModal("about")}
                className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-900 dark:hover:text-blue-400 transition-colors py-2 cursor-pointer"
              >
                About
              </button>
              <button
                onClick={() => {
                  const el = document.getElementById("portals-section");
                  if (el) el.scrollIntoView({ behavior: "smooth" });
                }}
                className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-900 dark:hover:text-blue-400 transition-colors py-2 cursor-pointer"
              >
                Services
              </button>
              <button
                onClick={() => setActiveModal("contact")}
                className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-900 dark:hover:text-blue-400 transition-colors py-2 cursor-pointer"
              >
                Contact
              </button>
              <button
                onClick={() => setActiveModal("help")}
                className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-900 dark:hover:text-blue-400 transition-colors py-2 cursor-pointer"
              >
                Help
              </button>
            </div>

            {/* Quick Access Portal Buttons (Right: [Dark Mode] [Track Application] [Apply for BPL Card] [Access Portal]) */}
            <div className="hidden lg:flex items-center gap-2.5 shrink-0">
              <ThemeToggle variant="header" />
              <button
                onClick={() => setActiveModal("download")}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold border border-slate-200 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-blue-900" />
                Track Application
              </button>
              <button
                onClick={() => setShowApplicationModal(true)}
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <FilePlus className="w-3.5 h-3.5" />
                Apply for BPL Card
              </button>
              <button
                onClick={() => {
                  if (user) {
                    navigate(`/${user.role}`);
                  } else {
                    const el = document.getElementById("portals-section");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                  }
                }}
                className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {user ? "Go to Dashboard" : "Access Portal"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mobile Menu Button */}
            <div className="flex items-center gap-2 lg:hidden">
              <ThemeToggle variant="header" />
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus:outline-none"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav Links */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-slate-100 px-4 py-3 space-y-2 animate-in slide-in-from-top duration-200">
            <button
              onClick={() => {
                window.scrollTo({ top: 0, behavior: "smooth" });
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 transition-colors"
            >
              Home
            </button>
            <button
              onClick={() => {
                setActiveModal("about");
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 transition-colors"
            >
              About
            </button>
            <button
              onClick={() => {
                const el = document.getElementById("portals-section");
                if (el) el.scrollIntoView({ behavior: "smooth" });
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 transition-colors"
            >
              Services
            </button>
            <button
              onClick={() => {
                setActiveModal("contact");
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 transition-colors"
            >
              Contact
            </button>
            <button
              onClick={() => {
                setActiveModal("help");
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-900 transition-colors"
            >
              Help
            </button>
            <button
              onClick={() => {
                setActiveModal("download");
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2 rounded-lg text-sm font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 transition-colors"
            >
              🔍 Track Application Status
            </button>
          </div>
        )}
      </nav>

      {/* Interactive Navigation Modals */}

      {/* 1. About Modal */}
      {activeModal === "about" && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-blue-900 text-white p-6 relative">
              <button onClick={() => setActiveModal(null)} className="absolute right-4 top-4 text-white/80 hover:text-white text-xl font-bold cursor-pointer">&times;</button>
              <div className="flex items-center gap-3">
                <Info className="w-6 h-6 text-amber-400" />
                <h3 className="font-display text-lg font-semibold">About National e-PDS</h3>
              </div>
              <p className="text-xs text-blue-200 mt-1">Transforming Food Security with Cutting-Edge Digital Governance</p>
            </div>
            <div className="p-6 md:p-8 space-y-6 max-h-[70vh] overflow-y-auto">
              <p className="text-sm text-slate-600 leading-relaxed">
                The **Electronic Public Distribution System (e-PDS)** is a milestone national initiative of the Government of India, designed to streamline food grain allocation under the National Food Security Act (NFSA). By modernizing traditional distribution networks, e-PDS guarantees secure and timely food delivery to more than 800 million citizens nationwide.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-150">
                  <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                    One Nation One Ration Card (ONORC)
                  </h4>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    Allows migratory beneficiaries to draw their entitled food grains from any Fair Price Shop (FPS) across India using fingerprint or iris biometrics.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-150">
                  <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                    End-to-End Tracking
                  </h4>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    Secures the supply chain from central Food Corporation of India (FCI) depots to regional godowns and local ration shops, preventing diversions.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200/50">
                <h4 className="font-bold text-xs text-amber-800 uppercase tracking-wider">Mission Statement</h4>
                <p className="text-xs text-amber-900 mt-1 leading-relaxed font-medium">
                  "To secure adequate, nutritious, and high-quality essential food grain supply at highly subsidized rates to priority households, through robust transparent technologies that empower citizens and eradicate structural corruption."
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Download e-Ration Card Modal */}
      {(activeModal === "ration-card" || activeModal === "download") && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-amber-600 text-white p-6 relative">
              <button onClick={() => setActiveModal(null)} className="absolute right-4 top-4 text-white/80 hover:text-white text-xl font-bold cursor-pointer">&times;</button>
              <div className="flex items-center gap-3">
                <FileDown className="w-6 h-6 text-white" />
                <h3 className="font-display text-lg font-semibold">Track BPL Application & Download e-Ration Card</h3>
              </div>
              <p className="text-xs text-amber-100 mt-1">Check real-time application approval status or print official digital ration cards</p>
            </div>
            
            <div className="p-6 md:p-8 space-y-6 max-h-[70vh] overflow-y-auto">
              {!searchedCard ? (
                <form onSubmit={handleCardSearch} className="space-y-4">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Enter your <strong>Application Reference Number</strong> (e.g. <span className="text-amber-600 font-mono font-bold">BPL-APP-2026-88120</span>), <strong>Ration Card Number</strong> (e.g. <span className="text-amber-600 font-mono font-bold">BPL293847581</span>), or registered <strong>Aadhaar Number</strong>.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Application Ref No. / BPL Card / Aadhaar
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={cardSearchNumber}
                        onChange={(e) => setCardSearchNumber(e.target.value)}
                        placeholder="e.g. BPL-APP-2026-88120 or BPL293847581"
                        required
                        className="flex-1 px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-sm font-medium"
                      />
                      <button
                        type="submit"
                        disabled={downloadLoading}
                        className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 shrink-0"
                      >
                        {downloadLoading ? "Searching..." : "Track Status"}
                      </button>
                    </div>
                  </div>
                  {downloadError && (
                    <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-100 p-3 rounded-lg">{downloadError}</p>
                  )}
                </form>
              ) : (
                <div className="space-y-6">
                  {/* Status Banner */}
                  {(searchedCard.status === "approved" || searchedCard.status === "Active") ? (
                    <div className="p-6 border-2 border-dashed border-amber-300 bg-amber-50/25 rounded-2xl relative shadow-sm overflow-hidden text-slate-800">
                      {/* Background Seal Watermark */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-3 pointer-events-none select-none">
                        <Globe className="w-72 h-72 text-amber-900" />
                      </div>

                      <div className="border border-amber-400 p-4 rounded-xl bg-white relative z-10 space-y-4">
                        {/* Top Gov Info */}
                        <div className="flex justify-between items-start border-b border-amber-200 pb-3 text-center sm:text-left gap-4 flex-col sm:flex-row">
                          <div>
                            <p className="text-xs font-bold text-blue-900">GOVERNMENT OF INDIA</p>
                            <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Department of Food and Civil Supplies</p>
                            <p className="text-[11px] font-bold text-slate-800 mt-1">Priority Household (BPL) Card</p>
                          </div>
                          <div className="text-right flex flex-col items-center sm:items-end">
                            <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-extrabold rounded-md border border-emerald-200 uppercase">
                              ✅ Status: Approved & Active
                            </span>
                            <p className="text-[9px] text-slate-400 mt-1">Ref: {searchedCard.applicationNumber || searchedCard.cardNumber}</p>
                          </div>
                        </div>

                        {/* Card details */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div className="space-y-2">
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold block">BPL CARD NUMBER</span>
                              <span className="font-mono font-bold text-slate-900 text-sm">{searchedCard.bplCardNumber || searchedCard.cardNumber}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold block">PRIMARY CARDHOLDER</span>
                              <span className="font-bold text-slate-800 text-sm">{searchedCard.fullName || searchedCard.cardholderName}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold block">AADHAAR SECURE LINK</span>
                              <span className="text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Verified ({searchedCard.aadhaarNumber || "Linked"})
                              </span>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold block">DISTRICT & AREA OFFICER</span>
                              <span className="font-semibold text-slate-800">{searchedCard.district || "District Office"} • {searchedCard.areaOfficerName || "Verified Officer"}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold block">RESIDENTIAL ADDRESS</span>
                              <span className="font-semibold text-slate-800 text-xs">{searchedCard.street || searchedCard.houseNo ? `${searchedCard.houseNo || ""}, ${searchedCard.street || ""}, ${searchedCard.village || ""}` : (searchedCard.fpsDealer || "Assigned FPS Station")}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 font-bold block">REGISTERED MEMBERS</span>
                              <span className="font-bold text-slate-800">{searchedCard.familyMembers?.length || searchedCard.familySize || 1} Members Registered</span>
                            </div>
                          </div>
                        </div>

                        {/* Quotas */}
                        <div className="bg-amber-50/50 p-3 rounded-lg border border-amber-200/40 text-xs">
                          <p className="font-semibold text-slate-700 mb-1.5 text-[10px] uppercase tracking-wider text-amber-800">Assigned Monthly Subsidized Quotas</p>
                          <div className="grid grid-cols-3 gap-2 text-center text-slate-800">
                            <div className="p-1 bg-white rounded border border-amber-100">
                              <span className="text-[9px] text-slate-400 block uppercase">Rice</span>
                              <span className="font-bold text-slate-800">{(searchedCard.familyMembers?.length || searchedCard.familySize || 1) * 5}.0 kg</span>
                            </div>
                            <div className="p-1 bg-white rounded border border-amber-100">
                              <span className="text-[9px] text-slate-400 block uppercase">Wheat</span>
                              <span className="font-bold text-slate-800">{(searchedCard.familyMembers?.length || searchedCard.familySize || 1) * 3}.0 kg</span>
                            </div>
                            <div className="p-1 bg-white rounded border border-amber-100">
                              <span className="text-[9px] text-slate-400 block uppercase">Ragi (Millet)</span>
                              <span className="font-bold text-slate-800">{(searchedCard.familyMembers?.length || searchedCard.familySize || 1) * 4}.0 kg</span>
                            </div>
                          </div>
                        </div>

                        {/* Digital QR Code validation footer */}
                        <div className="flex items-center justify-between gap-4 pt-3 border-t border-amber-100 flex-col sm:flex-row text-center sm:text-left">
                          <p className="text-[9px] text-slate-400 leading-normal max-w-xs">
                            *This is an official electronically generated e-Ration Card. Scan the QR code with any terminal to check real-time distribution audit records.
                          </p>
                          <div className="w-12 h-12 bg-slate-100 border border-amber-200 rounded flex flex-col items-center justify-center text-[6px] text-slate-400 shrink-0 select-none">
                            <div className="grid grid-cols-3 gap-1 p-1 w-full h-full opacity-60">
                              <div className="bg-slate-900 rounded-2xs"></div>
                              <div className="bg-slate-900 rounded-2xs"></div>
                              <div className="bg-slate-300 rounded-2xs"></div>
                              <div className="bg-slate-300 rounded-2xs"></div>
                              <div className="bg-slate-900 rounded-2xs"></div>
                              <div className="bg-slate-900 rounded-2xs"></div>
                              <div className="bg-slate-900 rounded-2xs"></div>
                              <div className="bg-slate-300 rounded-2xs"></div>
                              <div className="bg-slate-900 rounded-2xs"></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : searchedCard.status === "pending" ? (
                    <div className="p-6 border border-amber-200 bg-amber-50/60 rounded-2xl space-y-4 text-slate-800">
                      <div className="flex justify-between items-center pb-3 border-b border-amber-200/60">
                        <div>
                          <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold rounded-md uppercase tracking-wider">
                            ⏳ Status: Pending Admin Review
                          </span>
                          <h4 className="font-display font-bold text-base text-slate-900 mt-2 flex items-center gap-2 flex-wrap">
                            <span>BPL Card Application Reference:</span>
                            <span className="badge-reference-id">{searchedCard.applicationNumber}</span>
                          </h4>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-white p-4 rounded-xl border border-amber-100 shadow-2xs">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Applicant Name</span>
                          <span className="font-bold text-slate-900 text-sm">{searchedCard.fullName}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Assigned BPL Card No</span>
                          <span className="font-mono font-bold text-slate-800">{searchedCard.bplCardNumber}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">District & Area Officer</span>
                          <span className="font-semibold text-slate-800">{searchedCard.district} District • {searchedCard.areaOfficerName} ({searchedCard.areaOfficerLocality})</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Applied On</span>
                          <span className="font-semibold text-slate-800">{new Date(searchedCard.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                        </div>
                      </div>

                      <div className="bg-amber-100/60 p-3.5 rounded-xl text-xs text-amber-950 flex gap-2.5 items-start">
                        <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <p className="leading-relaxed font-medium">
                          Your BPL application is currently under review by the <strong>District Administrator</strong> for final approval. Your login credentials will activate as soon as Admin approval is granted.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 border border-rose-200 bg-rose-50/60 rounded-2xl space-y-4 text-slate-800">
                      <div className="flex justify-between items-center pb-3 border-b border-rose-200/60">
                        <div>
                          <span className="px-2.5 py-1 bg-rose-100 text-rose-900 border border-rose-300 text-[10px] font-extrabold rounded-md uppercase tracking-wider">
                            ❌ Status: Application Rejected
                          </span>
                          <h4 className="font-display font-bold text-base text-slate-900 mt-2 flex items-center gap-2 flex-wrap">
                            <span>Application Reference:</span>
                            <span className="badge-reference-id">{searchedCard.applicationNumber}</span>
                          </h4>
                        </div>
                      </div>

                      <div className="bg-white p-4 rounded-xl border border-rose-100 text-xs space-y-2">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Official Reason for Rejection</span>
                          <p className="font-bold text-rose-700 text-sm mt-0.5">{searchedCard.rejectionReason || "Criteria verification failed"}</p>
                        </div>
                        {searchedCard.officerNotes && (
                          <div className="pt-2 border-t border-slate-100">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block">Officer Remarks</span>
                            <p className="font-medium text-slate-700 text-xs mt-0.5">{searchedCard.officerNotes}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2.5 justify-end items-center flex-wrap pt-2">
                    <button
                      onClick={() => setSearchedCard(null)}
                      className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Search Another Record
                    </button>
                    {(searchedCard.status === "approved" || searchedCard.status === "Active") && (
                      <button
                        onClick={() => window.print()}
                        className="px-3.5 py-2 border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5"
                      >
                        <FileDown className="w-4 h-4" />
                        Print e-Card
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setActiveModal(null);
                        setShowRegisterAccountModal(true);
                      }}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <UserPlus className="w-4 h-4 text-slate-950" />
                      Register New Account
                    </button>
                    <button
                      onClick={() => {
                        setActiveModal(null);
                        setSelectedRole("customer");
                      }}
                      className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <User className="w-4 h-4 text-amber-400" />
                      Login to Account
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Stock Availability Modal */}
      {activeModal === "stock" && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-blue-900 text-white p-6 relative">
              <button onClick={() => setActiveModal(null)} className="absolute right-4 top-4 text-white/80 hover:text-white text-xl font-bold cursor-pointer">&times;</button>
              <div className="flex items-center gap-3">
                <Layers className="w-6 h-6 text-amber-400" />
                <h3 className="font-display text-lg font-semibold">National PDS Stock Explorer</h3>
              </div>
              <p className="text-xs text-blue-200 mt-1">Real-time godown stocks and grain distribution storage statistics</p>
            </div>
            
            <div className="p-6 md:p-8 space-y-6 max-h-[70vh] overflow-y-auto text-slate-800">
              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Select Regional Silo / Warehouse Depot
                </label>
                <select
                  value={selectedStockWarehouse}
                  onChange={(e) => setSelectedStockWarehouse(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-sm font-semibold text-slate-800"
                >
                  {stateWarehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Warehouse Details Cards */}
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-5">
                <div className="flex justify-between items-center border-b border-slate-200/60 pb-3 flex-col sm:flex-row text-center sm:text-left gap-2">
                  <div>
                    <h4 className="font-display font-bold text-slate-800">{currentWarehouse.name}</h4>
                    <p className="text-xs text-slate-400">Last Telemetry Sync: {currentWarehouse.lastUpdate}</p>
                  </div>
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-700 font-bold text-[10px] tracking-wide uppercase rounded-full border border-emerald-200/50">
                    {currentWarehouse.status}
                  </span>
                </div>

                <div className="space-y-4">
                  {/* Rice Stock */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-700">Subsidized Rice Grains</span>
                      <span className="font-bold text-slate-900 font-mono">
                        {currentWarehouse.rice.toLocaleString()} MT / {currentWarehouse.riceMax.toLocaleString()} MT ({Math.round((currentWarehouse.rice / currentWarehouse.riceMax) * 100)}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-blue-600 rounded-full transition-all duration-500"
                        style={{ width: `${(currentWarehouse.rice / currentWarehouse.riceMax) * 100}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Wheat Stock */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-700">Fortified Wheat Grains</span>
                      <span className="font-bold text-slate-900 font-mono">
                        {currentWarehouse.wheat.toLocaleString()} MT / {currentWarehouse.wheatMax.toLocaleString()} MT ({Math.round((currentWarehouse.wheat / currentWarehouse.wheatMax) * 100)}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-amber-500 rounded-full transition-all duration-500"
                        style={{ width: `${(currentWarehouse.wheat / currentWarehouse.wheatMax) * 100}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Ragi Stock */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-700">Organic Finger Millet (Ragi)</span>
                      <span className="font-bold text-slate-900 font-mono">
                        {currentWarehouse.ragi.toLocaleString()} MT / {currentWarehouse.ragiMax.toLocaleString()} MT ({Math.round((currentWarehouse.ragi / currentWarehouse.ragiMax) * 100)}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                        style={{ width: `${(currentWarehouse.ragi / currentWarehouse.ragiMax) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[10px] text-slate-400 leading-normal">
                *The above statistics represent live physical assets verified under the central PDS telemetry framework. Any deviations in local ration shop distribution must be reported to support immediately.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. Contact Modal */}
      {activeModal === "contact" && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-blue-900 text-white p-6 relative">
              <button onClick={() => setActiveModal(null)} className="absolute right-4 top-4 text-white/80 hover:text-white text-xl font-bold cursor-pointer">&times;</button>
              <div className="flex items-center gap-3">
                <PhoneCall className="w-6 h-6 text-amber-400" />
                <h3 className="font-display text-lg font-semibold">Contact Ministry Support</h3>
              </div>
              <p className="text-xs text-blue-200 mt-1">Official food assistance support and grievance redressing center</p>
            </div>
            
            <div className="p-6 md:p-8 space-y-6 max-h-[70vh] overflow-y-auto text-slate-800">
              {/* Helplines grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3.5 bg-slate-50 border border-slate-150 rounded-xl text-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Toll-Free Helpline</span>
                  <p className="text-base font-bold text-blue-950 mt-1">1967 / 1800-11-4000</p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-150 rounded-xl text-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Grievance Portal</span>
                  <p className="text-sm font-semibold text-amber-600 mt-1">pgportal.gov.in</p>
                </div>
              </div>

              {contactSubmitted ? (
                <div className="p-6 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2.5 text-emerald-700 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>Grievance Ticket Registered Successfully!</span>
                  </div>
                  {createdGrievance && (
                    <div className="p-3.5 bg-white border border-emerald-150 rounded-xl space-y-1.5 text-xs text-slate-700">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-slate-500">Ticket Number:</span>
                        <span className="badge-grievance-id">
                          #{createdGrievance.ticketNumber}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-slate-500">Assigned Officer:</span>
                        <span className="font-bold text-slate-900">{createdGrievance.officerName}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-slate-500">Officer Ward:</span>
                        <span className="font-medium text-slate-800">{createdGrievance.locality}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-slate-500">Status:</span>
                        <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          {createdGrievance.status}
                        </span>
                      </div>
                    </div>
                  )}
                  <p className="text-xs text-emerald-700 leading-relaxed">
                    Your grievance has been routed directly to <strong className="font-bold text-slate-900">{createdGrievance?.officerName || "the assigned officer"}</strong>. You will receive official updates via your registered email/phone.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setContactSubmitted(false);
                      setCreatedGrievance(null);
                      setContactForm({ name: "", cardNo: "", email: "", phone: "", officerId: "", category: "General Grievance", message: "" });
                    }}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    File Another Ticket
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider pb-1 border-b border-slate-100 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-900" />
                    Direct Grievance Filing Portal
                  </h4>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Your Full Name *</label>
                      <input
                        type="text"
                        required
                        value={contactForm.name}
                        onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                        placeholder="Ramesh Gupta"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/10 text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Ration Card ID</label>
                      <input
                        type="text"
                        value={contactForm.cardNo}
                        onChange={(e) => setContactForm({ ...contactForm, cardNo: e.target.value })}
                        placeholder="e.g. BPL293847581"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/10 text-xs font-medium"
                      />
                    </div>
                  </div>

                  {/* Assigned Officer and Area Field */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Designated District Area Officer & Ward *
                    </label>
                    <select
                      required
                      value={contactForm.officerId}
                      onChange={(e) => setContactForm({ ...contactForm, officerId: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-250 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/10 text-xs font-medium text-slate-900 bg-slate-50/80"
                    >
                      <option value="">-- Select Available Officer & Ward Area --</option>
                      {officersList.map((off) => (
                        <option key={off.id} value={off.id}>
                          {off.name} — {off.locality} ({off.district})
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Select officer in charge of your locality so the complaint routes directly to their dashboard.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Registered Email ID *</label>
                      <input
                        type="email"
                        required
                        value={contactForm.email}
                        onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                        placeholder="ramesh@gmail.com"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/10 text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Grievance Category</label>
                      <select
                        value={contactForm.category}
                        onChange={(e) => setContactForm({ ...contactForm, category: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/10 text-xs font-medium text-slate-800 bg-slate-50"
                      >
                        <option value="General Grievance">General Grievance / Query</option>
                        <option value="Ration Drive Schedule">Ration Drive Schedule / Non-availability</option>
                        <option value="Grain Quantity Issue">Grain Quantity / Short Weight</option>
                        <option value="Grain Quality Issue">Food Grain Quality Discrepancy</option>
                        <option value="Biometric Verification">Biometric / Aadhaar Authentication Fail</option>
                        <option value="Overcharging Violation">FPS Shop Overcharging Violation</option>
                        <option value="Family Member Update">Family Member Addition / Deletion Issue</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Grievance Details & Message *</label>
                    <textarea
                      required
                      rows={3}
                      value={contactForm.message}
                      onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                      placeholder="Specify your issue or complaint in detail..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/10 text-xs font-medium"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingGrievance}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {submittingGrievance ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        Routing Complaint to Officer...
                      </>
                    ) : (
                      "Submit & File Grievance Ticket"
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. Help / FAQ Modal */}
      {activeModal === "help" && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-blue-900 text-white p-6 relative">
              <button onClick={() => setActiveModal(null)} className="absolute right-4 top-4 text-white/80 hover:text-white text-xl font-bold cursor-pointer">&times;</button>
              <div className="flex items-center gap-3">
                <HelpCircle className="w-6 h-6 text-amber-400" />
                <h3 className="font-display text-lg font-semibold">e-PDS Help & FAQ Center</h3>
              </div>
              <p className="text-xs text-blue-200 mt-1">Common beneficiary questions, standard procedures, and system policies</p>
            </div>
            
            <div className="p-6 md:p-8 space-y-5 max-h-[70vh] overflow-y-auto text-slate-850">
              <p className="text-xs text-slate-500 leading-normal pb-3 border-b border-slate-100">
                Find rapid solutions for issues regarding One Nation One Ration Card, biometric allocation authentication, and family listing procedures.
              </p>

              <div className="space-y-4">
                {faqs.map((faq, idx) => (
                  <div key={idx} className="p-4 bg-slate-50 border border-slate-150 rounded-xl space-y-1.5">
                    <h4 className="font-display font-bold text-slate-900 text-sm flex gap-2">
                      <span className="text-blue-600 font-extrabold font-mono">Q{idx + 1}.</span>
                      {faq.q}
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed pl-5 font-normal">
                      {faq.a}
                    </p>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-200/40 text-xs flex gap-3 items-center">
                <Info className="w-5 h-5 text-blue-600 shrink-0" />
                <p className="text-[11px] text-blue-900 font-semibold">
                  Still need support? Please click the **Contact** menu inside the navigation bar to submit a direct ticket or dial our national toll-free helpline.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#040e24] text-white py-16 md:py-24 px-6 border-b border-sky-950/60 min-h-[580px] flex items-center justify-center">
        {/* Glowing Digital Dotted Wheat Cyber Background */}
        <DigitalWheatBackground />

        <div className="relative max-w-5xl mx-auto space-y-6 text-center z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-sky-500/10 border border-sky-400/30 rounded-full text-sky-300 text-xs font-semibold backdrop-blur-md shadow-sm">
            <Wheat className="w-3.5 h-3.5 text-amber-400" />
            National Public Distribution System (PDS)
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold tracking-tight leading-tight text-white max-w-3xl mx-auto drop-shadow-lg">
            Digital Food Grain <br />
            <span className="text-amber-400 drop-shadow-[0_2px_15px_rgba(245,158,11,0.35)]">
              Distribution System
            </span>
          </h1>
          <p className="text-slate-200 text-base md:text-lg max-w-2xl mx-auto leading-relaxed drop-shadow-sm font-normal">
            A transparent, cloud-managed digital platform connecting beneficiaries, regional ration dealers, and food ministry officials for secure, corruption-free Public Distribution Services.
          </p>

          {/* Quick Hero Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => {
                const el = document.getElementById("portals-section");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
              className="px-6 py-3.5 bg-blue-900/80 hover:bg-blue-800 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-blue-950/50 border border-sky-600/40 flex items-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-[0.98] backdrop-blur-md"
            >
              Access PDS Portals
              <ArrowRight className="w-4 h-4 text-amber-400" />
            </button>
            <button
              onClick={() => setShowApplicationModal(true)}
              className="px-6 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm rounded-xl transition-all shadow-lg shadow-amber-500/25 flex items-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-[0.98] border border-amber-300/40"
            >
              <FilePlus className="w-5 h-5 text-slate-950" />
              Apply for New BPL Card
            </button>
          </div>

          {/* National PDS Indicators */}
          <div className="grid grid-cols-3 gap-4 pt-4 max-w-md mx-auto">
            <div className="p-3 bg-slate-900/70 border border-sky-500/20 rounded-xl text-center backdrop-blur-md shadow-md hover:border-sky-400/40 transition-colors">
              <p className="text-xl font-bold text-amber-400">100%</p>
              <p className="text-[10px] text-slate-300 uppercase tracking-wider font-semibold">Paperless Logs</p>
            </div>
            <div className="p-3 bg-slate-900/70 border border-sky-500/20 rounded-xl text-center backdrop-blur-md shadow-md hover:border-sky-400/40 transition-colors">
              <p className="text-xl font-bold text-sky-400">Instant</p>
              <p className="text-[10px] text-slate-300 uppercase tracking-wider font-semibold">Receipts</p>
            </div>
            <div className="p-3 bg-slate-900/70 border border-emerald-500/20 rounded-xl text-center backdrop-blur-md shadow-md hover:border-emerald-400/40 transition-colors">
              <p className="text-xl font-bold text-emerald-400">Secure</p>
              <p className="text-[10px] text-slate-300 uppercase tracking-wider font-semibold">Stock Audits</p>
            </div>
          </div>
        </div>
      </section>

      {/* Latest Announcements Board */}
      <div className="bg-slate-50 dark:bg-[#0f172a] border-b border-slate-200/80 dark:border-[#334155] py-12 px-6">
        <div className="max-w-4xl mx-auto bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#334155] shadow-xs p-6 md:p-8">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100 dark:border-[#334155]">
            <div className="p-2 bg-amber-50 dark:bg-amber-950/40 rounded-lg text-amber-600 dark:text-amber-400">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Latest Announcements
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94a3b8]">Official updates from the Ministry of Consumer Affairs, Food and Public Distribution</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 dark:bg-[#1e293b] rounded-xl border border-slate-100 dark:border-[#334155] hover:border-slate-200 dark:hover:border-slate-600 hover:bg-slate-100/50 dark:hover:bg-[#283548] transition-all flex gap-3">
              <div className="w-2 h-2 rounded-full bg-amber-500 mt-1.5 shrink-0 animate-pulse"></div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-white">July Ration Allocation Released</p>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1">July month allocation quotas are dispatched to regional warehouses and fully ready for pickup.</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-[#1e293b] rounded-xl border border-slate-100 dark:border-[#334155] hover:border-slate-200 dark:hover:border-slate-600 hover:bg-slate-100/50 dark:hover:bg-[#283548] transition-all flex gap-3">
              <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0"></div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-white">New BPL Applications Open</p>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1">Eligible households can submit online portal applications for fresh Priority Household cards.</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-[#1e293b] rounded-xl border border-slate-100 dark:border-[#334155] hover:border-slate-200 dark:hover:border-slate-600 hover:bg-slate-100/50 dark:hover:bg-[#283548] transition-all flex gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0"></div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-white">Aadhaar Verification Deadline Extended</p>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1">Mandatory verification and linking deadline for active beneficiary cards has been extended.</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-[#1e293b] rounded-xl border border-slate-100 dark:border-[#334155] hover:border-slate-200 dark:hover:border-slate-600 hover:bg-slate-100/50 dark:hover:bg-[#283548] transition-all flex gap-3">
              <div className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0"></div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-white">Finger Millet (Ragi) Distribution Starts</p>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1">Finger Millet (Ragi) distribution under the Millet Initiative commences across centers from July 5.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Portals Access Section */}
      <div id="portals-section" className="py-16 bg-slate-50 dark:bg-[#0f172a] px-6 scroll-mt-16">
        <div className="max-w-6xl mx-auto text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-display font-bold text-slate-900 dark:text-white">National PDS Portal Access</h2>
          <p className="text-sm text-slate-500 dark:text-[#94a3b8] mt-2">Select your authorized role to access secure grain tracking utilities</p>
        </div>

        {/* 3 Login Portal Cards */}
        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 px-4">
          {/* Card 1: Customer */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-100 dark:border-[#334155] p-8 shadow-md hover:shadow-lg transition-all duration-300 group flex flex-col items-center text-center">
            <div className="w-14 h-14 bg-amber-50 dark:bg-amber-950/50 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400 mb-5 group-hover:scale-105 transition-all duration-200">
              <User className="w-7 h-7" />
            </div>
            <h3 className="font-display text-xl font-bold text-slate-800 dark:text-white mb-2">BPL Ration Card Holder</h3>
            <p className="text-sm text-slate-500 dark:text-[#cbd5e1] mb-6 flex-1 leading-relaxed">
              Check monthly rations allotment, trace real-time godown stocks, view next pick-up schedules, and generate digital secure receipts.
            </p>
            <button
              onClick={() => {
                if (user && user.role === "customer") {
                  navigate("/customer");
                } else {
                  setSelectedRole("customer");
                }
              }}
              className="btn-customer-portal-login w-full py-3 bg-[#0F766E] hover:bg-[#0D9488] dark:bg-[#0F766E] dark:hover:bg-[#0D9488] text-white rounded-xl text-sm font-semibold transition-all duration-150 shadow-sm cursor-pointer"
            >
              {user && user.role === "customer" ? "Go to Customer Dashboard" : "Customer Portal Login"}
            </button>
            <button
              onClick={() => setShowRegisterAccountModal(true)}
              className="w-full py-3 mt-2.5 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-xl text-sm transition-all duration-150 shadow-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-5 h-5 text-amber-400 shrink-0" />
              Register Customer Account
            </button>
            <button
              onClick={() => setShowApplicationModal(true)}
              className="w-full py-3 mt-2.5 bg-gradient-to-r from-amber-500 via-orange-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold rounded-xl text-sm transition-all duration-150 shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <FilePlus className="w-5 h-5 text-white shrink-0" />
              Apply for New BPL Card
            </button>
          </div>

          {/* Card 2: Area Officer */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-100 dark:border-[#334155] p-8 shadow-md hover:shadow-lg transition-all duration-300 group flex flex-col items-center text-center">
            <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/50 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 mb-5 group-hover:scale-105 transition-all duration-200">
              <Landmark className="w-7 h-7" />
            </div>
            <h3 className="font-display text-xl font-bold text-slate-800 dark:text-white mb-2">Area Ration Officer</h3>
            <p className="text-sm text-slate-500 dark:text-[#cbd5e1] mb-6 flex-1 leading-relaxed">
              Oversee locality customers, inspect real-time godown stock metrics, schedule grains dispatch timelines, and record distributions with safety audit logs.
            </p>
            <button
              onClick={() => {
                if (user && user.role === "officer") {
                  navigate("/officer");
                } else {
                  setSelectedRole("officer");
                }
              }}
              className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-sm font-semibold transition-all duration-150 shadow-sm cursor-pointer"
            >
              {user && user.role === "officer" ? "Go to Officer Dashboard" : "Officer Portal Login"}
            </button>
          </div>

          {/* Card 3: Admin */}
          <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-100 dark:border-[#334155] p-8 shadow-md hover:shadow-lg transition-all duration-300 group flex flex-col items-center text-center">
            <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-950/50 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-5 group-hover:scale-105 transition-all duration-200">
              <Shield className="w-7 h-7" />
            </div>
            <h3 className="font-display text-xl font-bold text-slate-800 dark:text-white mb-2">Ministry Admin</h3>
            <p className="text-sm text-slate-500 dark:text-[#cbd5e1] mb-6 flex-1 leading-relaxed">
              Audit nationwide BPL lists, evaluate officer performance metrics, reseed data tables, and trace comprehensive analytics curves across districts.
            </p>
            <button
              onClick={() => {
                if (user && user.role === "admin") {
                  navigate("/admin");
                } else {
                  setSelectedRole("admin");
                }
              }}
              className="w-full py-3 bg-emerald-900 hover:bg-emerald-800 text-white rounded-xl text-sm font-semibold transition-all duration-150 shadow-sm cursor-pointer"
            >
              {user && user.role === "admin" ? "Go to Admin Dashboard" : "Admin Portal Login"}
            </button>
          </div>
        </div>
      </div>

      {/* Food Grain Supply Chain & Distribution Operations */}
      <div className="py-16 bg-slate-100/70 dark:bg-[#0f172a] border-t border-slate-200/80 dark:border-[#334155] px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/50 px-3 py-1.5 rounded-full border border-amber-200 dark:border-amber-800/60">
              Supply Chain Operations
            </span>
            <h2 className="text-2xl md:text-3xl font-display font-bold text-slate-900 dark:text-white mt-4">
              End-to-End Food Grain Distribution Infrastructure
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#94a3b8] mt-2">
              From central Food Corporation of India (FCI) grain silos to last-mile Fair Price Shops (FPS), experience how technology guarantees food security across every district.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Stage 1: Central Grain Warehouses */}
            <div className="bg-white dark:bg-[#111827] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#334155] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col group">
              <div className="h-44 w-full bg-slate-900 relative overflow-hidden">
                <ImageWithFallback
                  src="https://images.unsplash.com/photo-1587293852726-70cdb56c2866?auto=format&fit=crop&w=800&q=80"
                  alt="Central FCI Grain Silos & Warehouses"
                  fallbackTitle="Central FCI Grain Silos & Depots"
                  fallbackIcon={Warehouse}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/80 via-transparent to-transparent"></div>
                <span className="absolute top-2.5 left-2.5 bg-slate-900/90 text-amber-400 font-mono text-[10px] font-bold px-2 py-0.5 rounded border border-amber-500/30">
                  STAGE 01
                </span>
                <span className="absolute bottom-2 left-2.5 text-[10px] text-slate-200 font-semibold bg-slate-950/70 px-2 py-0.5 rounded">
                  FCI Grain Reserves
                </span>
              </div>
              <div className="p-5 flex flex-col flex-1">
                <h3 className="font-display font-bold text-slate-900 dark:text-white text-sm">Central Silos & Reserves</h3>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1.5 leading-relaxed">
                  High-capacity Food Corporation of India (FCI) silos storing certified wheat and rice stocks with automated telemetry.
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#334155] flex items-center justify-between text-[11px] text-amber-700 dark:text-amber-400 font-bold">
                  <span>800+ Silo Depots</span>
                  <span>FCI Certified</span>
                </div>
              </div>
            </div>

            {/* Stage 2: GPS Tracked Distribution Fleet */}
            <div className="bg-white dark:bg-[#111827] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#334155] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col group">
              <div className="h-44 w-full bg-slate-900 relative overflow-hidden">
                <ImageWithFallback
                  src="https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=800&q=80"
                  alt="GPS Tracked Logistics Transport Fleet"
                  fallbackTitle="GPS Grain Transport Fleet"
                  fallbackIcon={Truck}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/80 via-transparent to-transparent"></div>
                <span className="absolute top-2.5 left-2.5 bg-blue-900/90 text-blue-300 font-mono text-[10px] font-bold px-2 py-0.5 rounded border border-blue-500/30">
                  STAGE 02
                </span>
                <span className="absolute bottom-2 left-2.5 text-[10px] text-slate-200 font-semibold bg-slate-950/70 px-2 py-0.5 rounded">
                  Geofenced Logistics
                </span>
              </div>
              <div className="p-5 flex flex-col flex-1">
                <h3 className="font-display font-bold text-slate-900 dark:text-white text-sm">GPS Grain Logistics Fleet</h3>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1.5 leading-relaxed">
                  Real-time route-tracked heavy transport vehicles delivering tamper-evident sealed grain sacks to local centers.
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#334155] flex items-center justify-between text-[11px] text-blue-800 dark:text-blue-400 font-bold">
                  <span>Smart Geofencing</span>
                  <span>Zero Diversion</span>
                </div>
              </div>
            </div>

            {/* Stage 3: Fair Price Shops (FPS) */}
            <div className="bg-white dark:bg-[#111827] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#334155] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col group">
              <div className="h-44 w-full bg-slate-900 relative overflow-hidden">
                <ImageWithFallback
                  src="https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=800&q=80"
                  alt="Biometric Fingerprint Authentication e-PoS Device"
                  fallbackTitle="Biometric e-PoS Scanner"
                  fallbackIcon={Fingerprint}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/80 via-transparent to-transparent"></div>
                <span className="absolute top-2.5 left-2.5 bg-emerald-800/90 text-emerald-300 font-mono text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                  STAGE 03
                </span>
                <span className="absolute bottom-2 left-2.5 text-[10px] text-slate-200 font-semibold bg-slate-950/70 px-2 py-0.5 rounded">
                  e-PoS Verified Stocks
                </span>
              </div>
              <div className="p-5 flex flex-col flex-1">
                <h3 className="font-display font-bold text-slate-900 dark:text-white text-sm">Biometric Fair Price Shops</h3>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1.5 leading-relaxed">
                  5.4+ Lakh Fair Price Shops equipped with electronic Point of Sale (e-PoS) devices and digital weighing scales.
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#334155] flex items-center justify-between text-[11px] text-emerald-800 dark:text-emerald-400 font-bold">
                  <span>e-PoS Verified</span>
                  <span>Instant Voucher</span>
                </div>
              </div>
            </div>

            {/* Stage 4: Beneficiary Family Fulfillment */}
            <div className="bg-white dark:bg-[#111827] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#334155] shadow-xs hover:shadow-md transition-all duration-300 flex flex-col group">
              <div className="h-44 w-full bg-slate-900 relative overflow-hidden">
                <ImageWithFallback
                  src="https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=800&q=80"
                  alt="Beneficiary Household Food Grains Package Delivery"
                  fallbackTitle="Beneficiary Household Delivery"
                  fallbackIcon={PackageCheck}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/80 via-transparent to-transparent"></div>
                <span className="absolute top-2.5 left-2.5 bg-amber-800/90 text-amber-200 font-mono text-[10px] font-bold px-2 py-0.5 rounded border border-amber-500/30">
                  STAGE 04
                </span>
                <span className="absolute bottom-2 left-2.5 text-[10px] text-slate-200 font-semibold bg-slate-950/70 px-2 py-0.5 rounded">
                  Fortified Rice & Wheat
                </span>
              </div>
              <div className="p-5 flex flex-col flex-1">
                <h3 className="font-display font-bold text-slate-900 dark:text-white text-sm">Beneficiary Household Delivery</h3>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1.5 leading-relaxed">
                  80+ Crore citizens receive clean, fortified grains (Rice, Wheat, Ragi) with complete digital receipts.
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#334155] flex items-center justify-between text-[11px] text-amber-900 dark:text-amber-400 font-bold">
                  <span>80 Cr Citizens</span>
                  <span>100% Subsidized</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Core Commodities Distributed Section */}
      <div className="py-16 bg-white dark:bg-[#0f172a] border-t border-slate-100 dark:border-[#334155] px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-3 py-1.5 rounded-full border border-transparent dark:border-blue-800/60">NFSA Authorized Grains</span>
            <h2 className="text-2xl md:text-3xl font-display font-bold text-slate-900 dark:text-white mt-4">Essential Food Commodity Support</h2>
            <p className="text-sm text-slate-500 dark:text-[#94a3b8] mt-2">
              High-quality, certified essential commodities systematically tracked and allocated to priority households under India's National Food Security standards.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Rice Card */}
            <div className="bg-slate-50 dark:bg-[#111827] rounded-2xl overflow-hidden border border-slate-100 dark:border-[#334155] shadow-xs flex flex-col group hover:shadow-md transition-all duration-300">
              <div className="h-48 w-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                <ImageWithFallback
                  src="https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80"
                  alt="Premium Rice Grains"
                  fallbackTitle="Subsidized Raw Rice Grains"
                  fallbackIcon={Wheat}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 bg-blue-900/95 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md">
                  White Grains Category
                </div>
              </div>
              <div className="p-6 flex flex-col flex-1">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Premium Raw Rice</h3>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1">High-nutrition polished white rice kernels, sourced from certified regional agricultural grain co-operatives.</p>
                <div className="mt-6 pt-4 border-t border-slate-200/60 dark:border-[#334155] flex justify-between items-center text-xs">
                  <span className="text-slate-400 dark:text-[#94a3b8] font-semibold uppercase tracking-wider text-[10px]">Standard Scale</span>
                  <span className="font-bold text-slate-800 dark:text-white">3.0 kg / Person</span>
                </div>
              </div>
            </div>

            {/* Wheat Card */}
            <div className="bg-slate-50 dark:bg-[#111827] rounded-2xl overflow-hidden border border-slate-100 dark:border-[#334155] shadow-xs flex flex-col group hover:shadow-md transition-all duration-300">
              <div className="h-48 w-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                <ImageWithFallback
                  src="https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80"
                  alt="Fortified Wheat Grains"
                  fallbackTitle="Fortified Whole Wheat"
                  fallbackIcon={Wheat}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 bg-amber-600/95 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md">
                  Fortified Nutrition
                </div>
              </div>
              <div className="p-6 flex flex-col flex-1">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Fortified Whole Wheat</h3>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1">Iron and micronutrient enriched premium wheat kernels, processed locally to support healthy community dietary plans.</p>
                <div className="mt-6 pt-4 border-t border-slate-200/60 dark:border-[#334155] flex justify-between items-center text-xs">
                  <span className="text-slate-400 dark:text-[#94a3b8] font-semibold uppercase tracking-wider text-[10px]">Standard Scale</span>
                  <span className="font-bold text-slate-800 dark:text-white">3.0 kg / Person</span>
                </div>
              </div>
            </div>

            {/* Ragi Card */}
            <div className="bg-slate-50 dark:bg-[#111827] rounded-2xl overflow-hidden border border-slate-100 dark:border-[#334155] shadow-xs flex flex-col group hover:shadow-md transition-all duration-300">
              <div className="h-48 w-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                <ImageWithFallback
                  src={ragiImage}
                  alt="Organic Finger Millet Seeds"
                  fallbackTitle="Organic Finger Millet (Ragi)"
                  fallbackIcon={Wheat}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 bg-emerald-700/95 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md">
                  Millet Initiative
                </div>
              </div>
              <div className="p-6 flex flex-col flex-1">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Organic Finger Millet (Ragi)</h3>
                <p className="text-xs text-slate-500 dark:text-[#cbd5e1] mt-1">Highly nutritious, calcium-rich ancient super millet seeds, promoting sustainable and climate-resilient agriculture.</p>
                <div className="mt-6 pt-4 border-t border-slate-200/60 dark:border-[#334155] flex justify-between items-center text-xs">
                  <span className="text-slate-400 dark:text-[#94a3b8] font-semibold uppercase tracking-wider text-[10px]">Standard Scale</span>
                  <span className="font-bold text-slate-800 dark:text-white">4.0 kg / Person</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 py-8 px-6 text-center text-xs border-t border-slate-900 no-print">
        <div className="max-w-4xl mx-auto space-y-3">
          <p>National Informatics Centre (NIC) • Government Food Security Portal Interface</p>
          <p>© 2026 Department of Food & Public Distribution. All Rights Reserved. Smart Grain Vault Network.</p>
        </div>
      </footer>

      {/* Login Modals */}
      {selectedRole && (
        <LoginModal
          key={`login-modal-${selectedRole}`}
          isOpen={true}
          onClose={() => setSelectedRole(null)}
          role={selectedRole}
          onOpenRegister={() => {
            setSelectedRole(null);
            setShowRegisterAccountModal(true);
          }}
        />
      )}

      {/* Account Registration Modal */}
      <BPLRegisterModal
        isOpen={showRegisterAccountModal}
        onClose={() => setShowRegisterAccountModal(false)}
        onSuccess={handleRegisterSuccess}
      />

      {/* Apply for New BPL Card Modal */}
      <BPLApplicationModal
        isOpen={showApplicationModal}
        onClose={() => setShowApplicationModal(false)}
        onSuccess={handleRegisterSuccess}
      />
    </div>
  );
}
