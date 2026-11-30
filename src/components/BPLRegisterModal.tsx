import React, { useState, useEffect } from "react";
import { calculateAgeFromDob, sanitizeDateInput } from "../utils/dateUtils";
import { X, Eye, EyeOff, Check, Upload, AlertCircle, Sparkles, User, FileText, CheckCircle2, MapPin, ShieldCheck, Phone, Mail, Building2 } from "lucide-react";

interface BPLRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (bplCardNumber: string) => void;
}

export default function BPLRegisterModal({ isOpen, onClose, onSuccess }: BPLRegisterModalProps) {
  // Form values
  const [name, setName] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");

  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("Bengaluru Urban");
  const [taluk, setTaluk] = useState("");
  const [village, setVillage] = useState("");
  const [pinCode, setPinCode] = useState("");

  // Area & Officer selection state
  const [officers, setOfficers] = useState<any[]>([]);
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>("");
  const [isOfficerManuallySelected, setIsOfficerManuallySelected] = useState(false);

  const [bplCardNumber, setBplCardNumber] = useState("");
  const [familyHeadName, setFamilyHeadName] = useState("");
  const [familyMembersCount, setFamilyMembersCount] = useState("1");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isConfirmed, setIsConfirmed] = useState(false);

  // Files
  const [aadhaarFile, setAadhaarFile] = useState<File | null>(null);
  const [bplFile, setBplFile] = useState<File | null>(null);
  const [dragActiveAadhaar, setDragActiveAadhaar] = useState(false);
  const [dragActiveBpl, setDragActiveBpl] = useState(false);

  // Password Visibility
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // State
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  // Fetch officers list on mount / open
  useEffect(() => {
    if (isOpen) {
      setIsOfficerManuallySelected(false);
      fetch("/api/auth/officers")
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            setOfficers(data);
            if (!selectedOfficerId) {
              setSelectedOfficerId(data[0].id);
            }
          }
        })
        .catch((err) => console.error("Failed to load officers list", err));
    }
  }, [isOpen]);

  // Auto-match officer when village changes
  useEffect(() => {
    if (!isOfficerManuallySelected && officers.length > 0 && village.trim()) {
      const match = officers.find(
        (o) =>
          o.locality.toLowerCase().includes(village.toLowerCase().trim())
      );
      if (match) {
        setSelectedOfficerId(match.id);
      }
    }
  }, [village, officers, isOfficerManuallySelected]);

  // Validation states
  const [errors, setErrors] = useState({
    name: "",
    aadhaar: "",
    phone: "",
    pinCode: "",
    password: "",
    passwordMatch: "",
    bplCard: "",
    familyHeadName: "",
    username: "",
  });

  // Calculate password strength (0 to 4)
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [passwordStrengthText, setPasswordStrengthText] = useState("Very Weak");

  useEffect(() => {
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
    if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

    setPasswordStrength(score);

    const texts = ["Very Weak", "Weak", "Medium", "Strong", "Very Strong"];
    setPasswordStrengthText(texts[score] || "Very Weak");
  }, [password]);

  // Real-time validations
  useEffect(() => {
    const newErrors = { ...errors };

    // Full Name Validation (only letters and spaces)
    if (name) {
      if (name.trim().length < 2) {
        newErrors.name = "Full name must be at least 2 characters.";
      } else if (!/^[a-zA-Z\s.']{2,50}$/.test(name.trim())) {
        newErrors.name = "Name must contain only alphabets and spaces (no numbers or special symbols).";
      } else {
        newErrors.name = "";
      }
    } else {
      newErrors.name = "";
    }

    // Aadhaar Validation (exactly 12 digits)
    if (aadhaarNumber && !/^\d{12}$/.test(aadhaarNumber)) {
      newErrors.aadhaar = "Aadhaar number must be exactly 12 digits.";
    } else {
      newErrors.aadhaar = "";
    }

    // Phone Validation (exactly 10 digits)
    if (phone && !/^\d{10}$/.test(phone)) {
      newErrors.phone = "Mobile number must be exactly 10 digits.";
    } else {
      newErrors.phone = "";
    }

    // PIN Code Validation (exactly 6 digits)
    if (pinCode && !/^\d{6}$/.test(pinCode)) {
      newErrors.pinCode = "PIN Code must be exactly 6 digits.";
    } else {
      newErrors.pinCode = "";
    }

    // Password Validation (minimum 6 characters, at least 1 number, at least 1 special character)
    if (password) {
      if (password.length < 6) {
        newErrors.password = "Password must be at least 6 characters.";
      } else if (!/\d/.test(password)) {
        newErrors.password = "Password must contain at least one numerical digit (0-9).";
      } else if (!/[^A-Za-z0-9]/.test(password)) {
        newErrors.password = "Password must contain at least one special character (@, #, $, %, etc.).";
      } else if (password.length > 32) {
        newErrors.password = "Password cannot exceed 32 characters.";
      } else {
        newErrors.password = "";
      }
    } else {
      newErrors.password = "";
    }

    // Passwords Match Validation
    if (confirmPassword) {
      if (password !== confirmPassword) {
        newErrors.passwordMatch = "Passwords do not match.";
      } else {
        newErrors.passwordMatch = "";
      }
    } else {
      newErrors.passwordMatch = "";
    }

    // BPL Card format validation (e.g. BPL554433221 - 6 to 15 alphanumeric characters)
    if (bplCardNumber) {
      if (!/^[A-Z0-9]+$/i.test(bplCardNumber)) {
        newErrors.bplCard = "Card number can only contain uppercase letters and numbers (no special characters/spaces).";
      } else if (bplCardNumber.length < 6) {
        newErrors.bplCard = "BPL Card Number must be at least 6 characters (e.g. BPL554433221).";
      } else if (bplCardNumber.length > 15) {
        newErrors.bplCard = "BPL Card Number cannot exceed 15 characters.";
      } else {
        newErrors.bplCard = "";
      }
    } else {
      newErrors.bplCard = "";
    }

    // Family Head Name validation
    if (familyHeadName) {
      if (familyHeadName.trim().length < 2) {
        newErrors.familyHeadName = "Family head name must be at least 2 characters.";
      } else if (!/^[a-zA-Z\s.']{2,50}$/.test(familyHeadName.trim())) {
        newErrors.familyHeadName = "Name must contain only alphabets and spaces (no numbers or special symbols).";
      } else {
        newErrors.familyHeadName = "";
      }
    } else {
      newErrors.familyHeadName = "";
    }

    // Username Validation (3 to 20 alphanumeric/underscore characters)
    if (username) {
      if (username.length < 3) {
        newErrors.username = "Username must be at least 3 characters.";
      } else if (username.length > 20) {
        newErrors.username = "Username cannot exceed 20 characters.";
      } else if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        newErrors.username = "Username can only contain letters, numbers, and underscores.";
      } else {
        newErrors.username = "";
      }
    } else {
      newErrors.username = "";
    }

    setErrors(newErrors);
  }, [name, aadhaarNumber, phone, pinCode, password, confirmPassword, bplCardNumber, familyHeadName, username]);

  if (!isOpen) return null;

  // Determine if all required fields are valid
  const isFormValid = 
    name.trim().length >= 2 &&
    /^\d{12}$/.test(aadhaarNumber) &&
    /^\d{10}$/.test(phone) &&
    bplCardNumber.trim().length >= 6 &&
    familyHeadName.trim().length >= 2 &&
    username.trim().length >= 3 &&
    password.length >= 6 &&
    password === confirmPassword &&
    isConfirmed &&
    aadhaarFile !== null &&
    bplFile !== null &&
    !errors.name &&
    !errors.aadhaar &&
    !errors.phone &&
    !errors.pinCode &&
    !errors.password &&
    !errors.passwordMatch &&
    !errors.bplCard &&
    !errors.familyHeadName &&
    !errors.username;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aadhaarFile || !bplFile) {
      setServerError("Please upload both Aadhaar Card Copy and BPL Certificate / Slip Copy.");
      return;
    }
    if (!isFormValid) return;

    setLoading(true);
    setServerError("");

    try {
      const response = await fetch("/api/auth/customer/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          bplCardNumber,
          aadhaarNumber,
          phone,
          email,
          dob,
          gender,
          address,
          district,
          taluk,
          village,
          pinCode,
          familyHeadName,
          familyMembersCount: Number(familyMembersCount) || 1,
          username,
          password,
          areaOfficerId: selectedOfficerId,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Registration failed");
      }

      setIsSubmitted(true);
    } catch (err: any) {
      setServerError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent, type: "aadhaar" | "bpl") => {
    e.preventDefault();
    if (type === "aadhaar") setDragActiveAadhaar(true);
    else setDragActiveBpl(true);
  };

  const handleDragLeave = (e: React.DragEvent, type: "aadhaar" | "bpl") => {
    e.preventDefault();
    if (type === "aadhaar") setDragActiveAadhaar(false);
    else setDragActiveBpl(false);
  };

  const handleDrop = (e: React.DragEvent, type: "aadhaar" | "bpl") => {
    e.preventDefault();
    if (type === "aadhaar") {
      setDragActiveAadhaar(false);
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        setAadhaarFile(e.dataTransfer.files[0]);
      }
    } else {
      setDragActiveBpl(false);
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        setBplFile(e.dataTransfer.files[0]);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: "aadhaar" | "bpl") => {
    if (e.target.files && e.target.files[0]) {
      if (type === "aadhaar") setAadhaarFile(e.target.files[0]);
      else setBplFile(e.target.files[0]);
    }
  };

  if (isSubmitted) {
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-100 overflow-hidden text-center animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-blue-950 text-white p-6 relative">
            <h3 className="font-display text-lg font-bold">Register Customer Account</h3>
          </div>
          <div className="p-8 space-y-6">
            <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 mx-auto border border-emerald-100 shadow-sm">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            
            <div className="space-y-2">
              <h4 className="text-xl font-bold text-slate-800">✅ Registration Successful</h4>
              <p className="text-slate-500 text-sm leading-relaxed">
                Your BPL ration card account has been created successfully.
              </p>
              <p className="text-xs bg-slate-50 border border-slate-100 p-2.5 rounded-lg font-mono text-slate-600">
                Card Number: <span className="font-bold text-blue-900">{bplCardNumber}</span>
              </p>
            </div>

            <p className="text-xs text-slate-400">
              You can now log in to check your live grain metrics and pick-up schedules using your BPL Card Number and Password.
            </p>

            <button
              type="button"
              onClick={() => onSuccess(bplCardNumber)}
              className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-sm font-bold shadow-md transition-all duration-150 cursor-pointer"
            >
              Go to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto cursor-pointer" onClick={onClose}>
      <div 
        className="bg-white rounded-2xl shadow-xl w-full max-w-2xl border border-slate-100 overflow-hidden my-8 cursor-default flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-blue-900 text-white p-5 shrink-0 flex justify-between items-center relative">
          <div>
            <h3 className="font-display text-lg font-bold">Register Customer Account</h3>
            <p className="text-xs text-blue-200 mt-0.5">Register to access BPL services and manage your benefits securely.</p>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition-all focus:outline-none cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body - Scrollable */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 text-xs text-slate-700">
          {serverError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              {serverError}
            </div>
          )}

          {/* SECTION 1: 👤 PERSONAL DETAILS */}
          <div className="space-y-4">
            <h4 className="font-display text-[13px] font-bold text-blue-950 flex items-center gap-1.5 pb-1 border-b border-slate-100 uppercase tracking-wider">
              <span>👤</span> Personal Details
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-slate-500">Full Name *</label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  placeholder="e.g. Anand Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value.replace(/[^a-zA-Z\s.']/g, ""))}
                  className={`w-full px-3.5 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 text-slate-800 font-medium ${
                    errors.name ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                  }`}
                />
                {errors.name && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" /> {errors.name}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-500">Aadhaar Number (12 Digits) *</label>
                <input
                  type="text"
                  maxLength={12}
                  required
                  placeholder="12-digit Aadhaar Card Number"
                  value={aadhaarNumber}
                  onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, ""))}
                  className={`w-full px-3.5 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 text-slate-800 font-medium font-mono ${
                    errors.aadhaar ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                  }`}
                />
                {errors.aadhaar && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.aadhaar}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-slate-500">Mobile Number (10 Digits) *</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-3.5 text-slate-500 font-bold font-mono text-xs">+91</span>
                  <input
                    type="text"
                    maxLength={10}
                    required
                    placeholder="10-digit mobile phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className={`w-full pl-11 pr-3.5 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 text-slate-800 font-medium font-mono ${
                      errors.phone ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                    }`}
                  />
                </div>
                {errors.phone && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.phone}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-500">Email Address (Optional)</label>
                <input
                  type="email"
                  placeholder="e.g. anand@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-slate-500 flex items-center justify-between">
                  <span>Date of Birth</span>
                  {dob && calculateAgeFromDob(dob) !== null && (
                    <span className="text-[10px] font-extrabold text-blue-900 bg-blue-100 px-2 py-0.5 rounded-md border border-blue-200">
                      Calculated Age: {calculateAgeFromDob(dob)} Yrs
                    </span>
                  )}
                </label>
                <input
                  type="date"
                  min="1900-01-01"
                  max={new Date().toISOString().split("T")[0]}
                  value={dob}
                  onChange={(e) => setDob(sanitizeDateInput(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                />
                {dob && calculateAgeFromDob(dob) !== null && (
                  <p className="text-[10px] text-emerald-700 font-bold mt-1 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                    Automatically calculated age: <strong>{calculateAgeFromDob(dob)} years old</strong>
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-500">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-semibold"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Third Gender">Third Gender / Other</option>
                </select>
              </div>
            </div>
          </div>

          {/* ADDRESS DETAILS */}
          <div className="space-y-4">
            <h4 className="font-display text-[13px] font-bold text-blue-950 flex items-center gap-1.5 pb-1 border-b border-slate-100 uppercase tracking-wider">
              <span>🏠</span> Address Details
            </h4>

            <div className="space-y-1">
              <label className="block font-bold text-slate-500">Full Address</label>
              <input
                type="text"
                placeholder="Door/House No., Street Name, Area Ward"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-slate-500">District</label>
                <input
                  type="text"
                  placeholder="e.g. Bengaluru Urban"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-500">PIN Code</label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-digit PIN"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ""))}
                  className={`w-full px-3.5 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 text-slate-800 font-medium font-mono ${
                    errors.pinCode ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                  }`}
                />
                {errors.pinCode && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.pinCode}
                  </p>
                )}
              </div>
            </div>

            {/* AREA & OFFICER SELECTION */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <label className="block font-bold text-slate-700 text-xs flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-blue-950 font-bold">
                  <MapPin className="w-4 h-4 text-amber-500" />
                  Select Your Rations Area / Jurisdiction *
                </span>
                <span className="text-[10px] text-slate-400 font-normal">Auto-assigns area officer</span>
              </label>

              <select
                required
                value={selectedOfficerId}
                onChange={(e) => {
                  setSelectedOfficerId(e.target.value);
                  setIsOfficerManuallySelected(true);
                }}
                className="w-full px-3.5 py-2.5 border border-blue-200 rounded-xl bg-blue-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-900 font-bold text-xs cursor-pointer"
              >
                {officers.map((off) => (
                  <option key={off.id} value={off.id}>
                    📍 {off.locality} — District: {off.district} (Officer: {off.name})
                  </option>
                ))}
              </select>

              {/* Selected Officer Display Card */}
              {(() => {
                const currentOfficer = officers.find((o) => o.id === selectedOfficerId) || officers[0];
                if (!currentOfficer) return null;
                return (
                  <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-sm space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
                        <div>
                          <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Assigned Area Officer</p>
                          <h5 className="font-bold text-sm text-white">{currentOfficer.name}</h5>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full text-[10px] font-extrabold uppercase">
                        In Charge
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-0.5">
                      <div className="flex items-center gap-2 text-slate-300">
                        <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold uppercase">Area Jurisdiction</span>
                          <span className="font-semibold text-white">{currentOfficer.locality}, {currentOfficer.district}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-slate-300">
                        <Phone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold uppercase">Official Contact Phone</span>
                          <span className="font-mono font-semibold text-white">+91 {currentOfficer.phone}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-slate-300 col-span-1 sm:col-span-2">
                        <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold uppercase">Official Email Address</span>
                          <span className="font-mono text-slate-300">{currentOfficer.email}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* SECTION 2: 🆔 BPL DETAILS */}
          <div className="space-y-4">
            <h4 className="font-display text-[13px] font-bold text-blue-950 flex items-center gap-1.5 pb-1 border-b border-slate-100 uppercase tracking-wider">
              <span>🆔</span> BPL Details
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-slate-500">BPL Ration Card Number *</label>
                <input
                  type="text"
                  required
                  maxLength={15}
                  placeholder="e.g. BPL554433221"
                  value={bplCardNumber}
                  onChange={(e) => setBplCardNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  className={`w-full px-3.5 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 text-slate-800 font-semibold font-mono ${
                    errors.bplCard ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                  }`}
                />
                {errors.bplCard && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" /> {errors.bplCard}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-500">Family Head Name *</label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  placeholder="Name of Card Holder"
                  value={familyHeadName}
                  onChange={(e) => setFamilyHeadName(e.target.value.replace(/[^a-zA-Z\s.']/g, ""))}
                  className={`w-full px-3.5 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 text-slate-800 font-medium ${
                    errors.familyHeadName ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                  }`}
                />
                {errors.familyHeadName && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" /> {errors.familyHeadName}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-500">Number of Family Members *</label>
                <select
                  value={familyMembersCount}
                  onChange={(e) => setFamilyMembersCount(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-semibold"
                >
                  <option value="1">1 (Single Person)</option>
                  <option value="2">2 Members</option>
                  <option value="3">3 Members</option>
                  <option value="4">4 Members</option>
                  <option value="5">5 Members</option>
                  <option value="6">6 Members</option>
                  <option value="7">7 Members</option>
                  <option value="8">8 Members</option>
                </select>
              </div>
            </div>

            {/* Drag & Drop File Upload Areas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {/* Aadhaar File Upload */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-700">
                    Upload Aadhaar Card Copy <span className="text-rose-500 font-bold">*</span>
                  </label>
                  {!aadhaarFile ? (
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      Mandatory
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Uploaded
                    </span>
                  )}
                </div>
                <div
                  onDragOver={(e) => handleDragOver(e, "aadhaar")}
                  onDragLeave={(e) => handleDragLeave(e, "aadhaar")}
                  onDrop={(e) => handleDrop(e, "aadhaar")}
                  className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                    dragActiveAadhaar 
                      ? "border-blue-500 bg-blue-50/50" 
                      : aadhaarFile 
                      ? "border-emerald-400 bg-emerald-50/20" 
                      : "border-amber-300/80 bg-amber-50/10 hover:border-amber-400"
                  }`}
                  onClick={() => document.getElementById("aadhaar-input")?.click()}
                >
                  <input
                    type="file"
                    id="aadhaar-input"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, "aadhaar")}
                    accept="image/*,application/pdf"
                  />
                  {aadhaarFile ? (
                    <div className="flex items-center justify-center gap-2 text-emerald-700">
                      <Check className="w-5 h-5" />
                      <div className="text-left">
                        <p className="font-bold text-[11px] truncate max-w-[180px]">{aadhaarFile.name}</p>
                        <p className="text-[10px] text-slate-400">File uploaded successfully</p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-400 space-y-1">
                      <Upload className="w-6 h-6 mx-auto text-amber-500/80" />
                      <p className="font-semibold text-[11px] text-slate-700">Drag & Drop or Click to Upload *</p>
                      <p className="text-[9px] text-slate-400">PDF, JPG, PNG (Max 5MB)</p>
                    </div>
                  )}
                </div>
              </div>

              {/* BPL File Upload */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-700">
                    Upload BPL Certificate / Slip Copy <span className="text-rose-500 font-bold">*</span>
                  </label>
                  {!bplFile ? (
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      Mandatory
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Uploaded
                    </span>
                  )}
                </div>
                <div
                  onDragOver={(e) => handleDragOver(e, "bpl")}
                  onDragLeave={(e) => handleDragLeave(e, "bpl")}
                  onDrop={(e) => handleDrop(e, "bpl")}
                  className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                    dragActiveBpl 
                      ? "border-blue-500 bg-blue-50/50" 
                      : bplFile 
                      ? "border-emerald-400 bg-emerald-50/20" 
                      : "border-amber-300/80 bg-amber-50/10 hover:border-amber-400"
                  }`}
                  onClick={() => document.getElementById("bpl-input")?.click()}
                >
                  <input
                    type="file"
                    id="bpl-input"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, "bpl")}
                    accept="image/*,application/pdf"
                  />
                  {bplFile ? (
                    <div className="flex items-center justify-center gap-2 text-emerald-700">
                      <Check className="w-5 h-5" />
                      <div className="text-left">
                        <p className="font-bold text-[11px] truncate max-w-[180px]">{bplFile.name}</p>
                        <p className="text-[10px] text-slate-400">File uploaded successfully</p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-400 space-y-1">
                      <Upload className="w-6 h-6 mx-auto text-amber-500/80" />
                      <p className="font-semibold text-[11px] text-slate-700">Drag & Drop or Click to Upload *</p>
                      <p className="text-[9px] text-slate-400">PDF, JPG, PNG (Max 5MB)</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 3: 🔒 ACCOUNT CREDENTIALS */}
          <div className="space-y-4">
            <h4 className="font-display text-[13px] font-bold text-blue-950 flex items-center gap-1.5 pb-1 border-b border-slate-100 uppercase tracking-wider">
              <span>🔒</span> Account Credentials
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="block font-bold text-slate-500">Username *</label>
                <input
                  type="text"
                  required
                  placeholder="Choose unique username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
                  className={`w-full px-3.5 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 text-slate-800 font-medium ${
                    errors.username ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                  }`}
                />
                {errors.username && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.username}
                  </p>
                )}
              </div>

              <div className="space-y-1 relative">
                <label className="block font-bold text-slate-500">Password *</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    maxLength={32}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`w-full pl-3.5 pr-10 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 font-mono font-bold text-slate-800 ${
                      errors.password ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 hover:text-blue-900 text-slate-400 focus:outline-none cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" /> {errors.password}
                  </p>
                )}

                {/* Password Requirements Checklist */}
                {password && (
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                    <span className={`px-2 py-0.5 rounded-md font-semibold flex items-center gap-1 transition-all ${
                      password.length >= 6 ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500 border border-slate-200"
                    }`}>
                      {password.length >= 6 ? "✓" : "•"} 6+ chars
                    </span>
                    <span className={`px-2 py-0.5 rounded-md font-semibold flex items-center gap-1 transition-all ${
                      /\d/.test(password) ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500 border border-slate-200"
                    }`}>
                      {/\d/.test(password) ? "✓" : "•"} 1+ number (0-9)
                    </span>
                    <span className={`px-2 py-0.5 rounded-md font-semibold flex items-center gap-1 transition-all ${
                      /[^A-Za-z0-9]/.test(password) ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500 border border-slate-200"
                    }`}>
                      {/[^A-Za-z0-9]/.test(password) ? "✓" : "•"} 1+ special char (!@#$)
                    </span>
                  </div>
                )}

                {/* Password Strength Indicator */}
                {password && !errors.password && (
                  <div className="mt-1.5 space-y-1 animate-fadeIn">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="font-semibold text-slate-400">Strength:</span>
                      <span className={`font-bold ${
                        passwordStrength <= 1 ? "text-red-500" :
                        passwordStrength === 2 ? "text-amber-500" :
                        passwordStrength === 3 ? "text-blue-600" : "text-emerald-500"
                      }`}>{passwordStrengthText}</span>
                    </div>
                    <div className="flex gap-1 h-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`flex-1 rounded-full ${
                            step <= passwordStrength
                              ? passwordStrength <= 1 ? "bg-red-500" :
                                passwordStrength === 2 ? "bg-amber-500" :
                                passwordStrength === 3 ? "bg-blue-600" : "bg-emerald-500"
                              : "bg-slate-100"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1 relative">
                <label className="block font-bold text-slate-500">Confirm Password *</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    maxLength={32}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={`w-full pl-3.5 pr-10 py-2.5 border rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 font-mono font-bold text-slate-800 ${
                      errors.passwordMatch ? "border-red-300 focus:ring-red-500/20" : "border-slate-200 focus:ring-blue-500/20"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-3 hover:text-blue-900 text-slate-400 focus:outline-none cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.passwordMatch && (
                  <p className="text-red-500 text-[10px] mt-0.5 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" /> {errors.passwordMatch}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* VERIFICATION CHECKBOX */}
          <div className="border-t border-slate-100 pt-4">
            <label className="flex items-start gap-2.5 p-3.5 bg-slate-50 hover:bg-slate-100/60 rounded-xl cursor-pointer transition-all border border-slate-100">
              <input
                type="checkbox"
                checked={isConfirmed}
                onChange={(e) => setIsConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900 shrink-0 cursor-pointer"
              />
              <span className="font-semibold text-slate-600 leading-normal">
                I confirm that the information provided is correct. I agree to register for accessing Low-Income Group (BPL) welfare programs securely.
              </span>
            </label>
          </div>

          {/* Buttons Footer inside form */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid || loading}
              className="px-6 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md cursor-pointer flex items-center gap-1.5"
            >
              {loading ? "Registering..." : "Register BPL Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
