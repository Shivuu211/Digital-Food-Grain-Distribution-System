import React, { useState, useEffect } from "react";
import jsPDF from "jspdf";
import { calculateAgeFromDob, sanitizeDateInput } from "../utils/dateUtils";
import {
  X,
  Check,
  Upload,
  AlertCircle,
  User,
  FileText,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Phone,
  Mail,
  Building2,
  Plus,
  Trash2,
  FileCheck,
  Printer,
  ChevronRight,
  ChevronLeft,
  DollarSign,
  Users,
  Eye,
  EyeOff,
  Sparkles,
  HelpCircle,
  FileSpreadsheet
} from "lucide-react";

interface BPLApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (bplCardNumber: string) => void;
}

interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  age: string;
  dob?: string;
  gender: string;
  aadhaar: string;
}

interface UploadedDocument {
  file: File | null;
  name: string;
  required: boolean;
  status: "pending" | "uploaded" | "error";
  description: string;
  dataUrl?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
}

export default function BPLApplicationModal({ isOpen, onClose, onSuccess }: BPLApplicationModalProps) {
  // Current Step (1: Applicant, 2: Address, 3: Family, 4: Documents, 5: Review & Account)
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Step 1: Applicant Details
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState("");
  const [dob, setDob] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [annualIncome, setAnnualIncome] = useState("");
  const [occupation, setOccupation] = useState("");
  const [casteCategory, setCasteCategory] = useState("General");

  // Step 2: Address & Jurisdiction Details
  const [houseNo, setHouseNo] = useState("");
  const [street, setStreet] = useState("");
  const [district, setDistrict] = useState("Bengaluru Urban");
  const [taluk, setTaluk] = useState("");
  const [village, setVillage] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [fpsDealerCode, setFpsDealerCode] = useState("");

  // Area Officers
  const [officers, setOfficers] = useState<any[]>([]);
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>("");
  const [isOfficerManuallySelected, setIsOfficerManuallySelected] = useState(false);

  // Step 3: Family Members Details
  const [familyHeadName, setFamilyHeadName] = useState("");
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([
    { id: "1", name: "", relation: "Head of Family", age: "", gender: "", aadhaar: "" }
  ]);

  // Step 4: Documents Upload State
  const [documents, setDocuments] = useState<{ [key: string]: UploadedDocument }>({
    identityProof: {
      file: null,
      name: "Identity Proof (Aadhaar / Voter ID / Passport)",
      required: true,
      status: "pending",
      description: "Clear copy of Aadhaar Card or Voter ID Card"
    },
    addressProof: {
      file: null,
      name: "Proof of Residence (Electricity Bill / Rent Receipt)",
      required: true,
      status: "pending",
      description: "Utility bill or Gram Panchayat domicile receipt"
    },
    incomeCert: {
      file: null,
      name: "Income Certificate (Revenue / Tahsildar Office)",
      required: true,
      status: "pending",
      description: "Valid certificate proving annual family income < ₹1,20,000"
    },
    photoHead: {
      file: null,
      name: "Passport Photo of Family Head",
      required: true,
      status: "pending",
      description: "Recent passport-sized photo (JPG / PNG)"
    },
    casteCert: {
      file: null,
      name: "Caste / Community Certificate (SC / ST / OBC)",
      required: false,
      status: "pending",
      description: "If applicable for reservation benefits"
    },
    selfDeclaration: {
      file: null,
      name: "Signed Self-Declaration Affidavit",
      required: true,
      status: "pending",
      description: "Form BPL-SD signed by applicant"
    }
  });

  // Drag Active State map
  const [dragActiveDoc, setDragActiveDoc] = useState<string | null>(null);

  // Step 5: Credentials & Submit
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isDeclared, setIsDeclared] = useState(false);

  // Application State
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [generatedRefNo, setGeneratedRefNo] = useState("");
  const [generatedBplNumber, setGeneratedBplNumber] = useState("");

  // Fetch officers on open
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
        .catch((err) => console.error("Failed to load officers", err));
    }
  }, [isOpen]);

  // Auto match officer when village changes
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

  // Keep family head name synced with Full Name initially
  useEffect(() => {
    if (fullName && (!familyHeadName || familyHeadName === familyMembers[0]?.name)) {
      setFamilyHeadName(fullName);
      setFamilyMembers((prev) => {
        const copy = [...prev];
        if (copy[0]) copy[0].name = fullName;
        return copy;
      });
    }
  }, [fullName]);

  if (!isOpen) return null;

  // Add Family Member
  const handleAddMember = () => {
    setFamilyMembers((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        name: "",
        relation: "Spouse",
        age: "",
        gender: "Male",
        aadhaar: ""
      }
    ]);
  };

  // Remove Family Member
  const handleRemoveMember = (id: string) => {
    if (familyMembers.length <= 1) return;
    setFamilyMembers((prev) => prev.filter((m) => m.id !== id));
  };

  // Update Family Member Field
  const handleUpdateMember = (id: string, field: keyof FamilyMember, value: string) => {
    setFamilyMembers((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          const updated = { ...m, [field]: value };
          if (field === "dob" && value) {
            const computedAge = calculateAgeFromDob(value);
            if (computedAge !== null) {
              updated.age = computedAge.toString();
            }
          }
          return updated;
        }
        return m;
      })
    );
  };

  // Handle Document File Change
  const handleFileSelect = (key: string, file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setDocuments((prev) => ({
        ...prev,
        [key]: {
          ...prev[key],
          file,
          dataUrl,
          fileName: file.name,
          fileType: file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg"),
          fileSize: file.size,
          status: "uploaded",
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleDropDoc = (e: React.DragEvent, key: string) => {
    e.preventDefault();
    setDragActiveDoc(null);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(key, e.dataTransfer.files[0]);
    }
  };

  // Auto-generate BPL Card Number
  const generateNewBplCardNumber = () => {
    const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
    return `BPL${randomDigits}`;
  };

  // Form Submission
  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");

    if (!isDeclared) {
      setServerError("Please accept the declaration confirming accuracy of details and BPL income status.");
      return;
    }

    if (password && confirmPassword && password !== confirmPassword) {
      setServerError("Passwords do not match.");
      return;
    }

    setLoading(true);

    const bplCardNum = generateNewBplCardNumber();
    const refNumber = `BPL-APP-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

    try {
      // Map documents payload cleanly with full fileData (base64 Data URL)
      const docsPayload = await Promise.all(
        Object.entries(documents).map(async ([key, val]: [string, any]) => {
          let fileData = val.dataUrl;
          if (!fileData && val.file) {
            fileData = await new Promise<string>((resolve) => {
              const r = new FileReader();
              r.onload = () => resolve((r.result as string) || "");
              r.onerror = () => resolve("");
              r.readAsDataURL(val.file);
            });
          }
          const isUploaded = Boolean(val.file !== null || (fileData && fileData.length > 0));
          return {
            key,
            name: val.name || key,
            required: Boolean(val.required),
            uploaded: isUploaded,
            fileName: isUploaded ? (val.fileName || val.file?.name || `${key}_document.pdf`) : "Not Uploaded",
            fileType: isUploaded ? (val.fileType || val.file?.type || (fileData?.startsWith("data:image/") ? "image/jpeg" : "application/pdf")) : undefined,
            fileSize: isUploaded ? (val.fileSize || val.file?.size || (fileData ? Math.round((fileData.length * 3) / 4) : 0)) : 0,
            fileData: isUploaded ? (fileData || undefined) : undefined,
            uploadedAt: isUploaded ? new Date().toISOString() : undefined,
          };
        })
      );

      // Submit application directly to Admin approval queue
      const res = await fetch("/api/bpl-applications/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          aadhaarNumber: aadhaarNumber || "123456789012",
          phone: phone || "9876543210",
          email,
          dob,
          gender,
          annualIncome: Number(annualIncome) || 75000,
          occupation,
          casteCategory,
          houseNo,
          street,
          district,
          taluk,
          village,
          pinCode,
          familyHeadName: familyHeadName || fullName,
          familyMembers: familyMembers.map((m) => ({
            name: m.name,
            relation: m.relation,
            age: m.age,
            gender: m.gender,
            aadhaar: m.aadhaar
          })),
          documents: docsPayload,
          username: username || `user_${bplCardNum.toLowerCase()}`,
          password,
          areaOfficerId: selectedOfficerId
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit BPL card application");
      }

      setGeneratedBplNumber(data.bplCardNumber || bplCardNum);
      setGeneratedRefNo(data.applicationNumber || refNumber);
      setIsSubmitted(true);
    } catch (err: any) {
      setServerError(err.message || "An error occurred while submitting your application.");
    } finally {
      setLoading(false);
    }
  };

  const handlePrintSlip = () => {
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      // Colors
      const primaryBlue = [30, 58, 138]; // #1e3a8a
      const goldAccent = [217, 119, 6];  // #d97706
      const darkSlate = [15, 23, 42];    // #0f172a
      const mutedGray = [100, 116, 139]; // #64748b

      // Page Border
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.5);
      doc.roundedRect(10, 10, 190, 277, 3, 3);

      // Top Emblem / Header Band
      doc.setFillColor(30, 58, 138);
      doc.rect(10, 10, 190, 26, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text("MINISTRY OF CONSUMER AFFAIRS, FOOD & PUBLIC DISTRIBUTION", 105, 20, { align: "center" });
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text("DEPARTMENT OF FOOD & CIVIL SUPPLIES • NATIONAL FOOD SECURITY PORTAL (NFSA)", 105, 28, { align: "center" });

      // Title
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text("NEW BPL RATION CARD APPLICATION ACKNOWLEDGMENT", 105, 47, { align: "center" });

      // Status Pill
      doc.setFillColor(239, 246, 255);
      doc.setDrawColor(191, 219, 254);
      doc.roundedRect(65, 52, 80, 8, 2, 2, "FD");
      doc.setTextColor(30, 64, 175);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("APPLICATION STATUS: PENDING VERIFICATION", 105, 57.5, { align: "center" });

      // Application Key Details Box
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(15, 66, 180, 28, 2, 2, "FD");

      // Ref No
      doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text("APPLICATION REFERENCE NUMBER", 22, 74);
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.setFontSize(14);
      doc.text(generatedRefNo || "BPL-APP-2026-70172", 22, 84);

      // Generated BPL Card No
      doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text("GENERATED BPL RATION CARD NO.", 115, 74);
      doc.setTextColor(goldAccent[0], goldAccent[1], goldAccent[2]);
      doc.setFontSize(14);
      doc.text(generatedBplNumber || "BPL72160940", 115, 84);

      // Section: Applicant Details
      doc.setFillColor(241, 245, 249);
      doc.rect(15, 100, 180, 7, "F");
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("1. PRIMARY APPLICANT INFORMATION", 18, 105);

      const applicantFields = [
        ["Full Name", fullName || "-"],
        ["Aadhaar Number", aadhaarNumber ? `${aadhaarNumber.slice(0, 4)} ${aadhaarNumber.slice(4, 8)} ${aadhaarNumber.slice(8, 12)}` : "-"],
        ["Date of Birth / Age", dob ? `${dob} (${calculateAgeFromDob(dob)} yrs)` : "-"],
        ["Gender", gender || "-"],
        ["Mobile Number", phone ? `+91 ${phone}` : "-"],
        ["Email Address", email || "Not Provided"],
        ["Annual Family Income", annualIncome ? `INR ${Number(annualIncome).toLocaleString("en-IN")} / Year` : "-"],
        ["Occupation / Category", occupation ? `${occupation} (${casteCategory})` : casteCategory || "BPL Category"],
      ];

      doc.setDrawColor(226, 232, 240);
      doc.rect(15, 107, 180, 40);

      let gridY = 114;
      for (let i = 0; i < applicantFields.length; i += 2) {
        const f1 = applicantFields[i];
        const f2 = applicantFields[i + 1];

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
        doc.text(f1[0] + ":", 18, gridY);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
        doc.text(f1[1], 55, gridY);

        if (f2) {
          doc.setFont("helvetica", "normal");
          doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
          doc.text(f2[0] + ":", 108, gridY);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
          doc.text(f2[1], 145, gridY);
        }
        gridY += 9;
      }

      // Section: Address & Assigned Jurisdiction
      doc.setFillColor(241, 245, 249);
      doc.rect(15, 153, 180, 7, "F");
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("2. RESIDENTIAL ADDRESS & JURISDICTION", 18, 158);

      doc.setDrawColor(226, 232, 240);
      doc.rect(15, 160, 180, 24);

      const addressStr = [houseNo, street, village, taluk].filter(Boolean).join(", ") || "-";
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
      doc.text("Street Address:", 18, 167);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(addressStr, 55, 167);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
      doc.text("District & PIN:", 18, 175);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(`${district || "-"} - ${pinCode || "-"}`, 55, 175);

      const assignedOff = officers.find((o) => o.district?.toLowerCase() === district?.toLowerCase()) || officers[0];
      doc.setFont("helvetica", "normal");
      doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
      doc.text("Assigned Officer:", 108, 167);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
      doc.text(`${assignedOff?.name || "Area Officer"} (${assignedOff?.locality || "Ward Office"})`, 140, 167);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
      doc.text("Officer Contact:", 108, 175);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.text(`+91 ${assignedOff?.phone || "9876543210"}`, 140, 175);

      // Section: Family Members Table
      doc.setFillColor(241, 245, 249);
      doc.rect(15, 189, 180, 7, "F");
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text(`3. REGISTERED FAMILY MEMBERS (${familyMembers.length} Person(s))`, 18, 194);

      // Table Header
      doc.setFillColor(248, 250, 252);
      doc.rect(15, 196, 180, 6, "F");
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
      doc.text("#", 18, 200.5);
      doc.text("MEMBER NAME", 26, 200.5);
      doc.text("RELATION", 80, 200.5);
      doc.text("AGE / GENDER", 120, 200.5);
      doc.text("AADHAAR NUMBER", 155, 200.5);

      let memberY = 206;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);

      familyMembers.forEach((m, idx) => {
        if (memberY < 240) {
          doc.text(`${idx + 1}`, 18, memberY);
          doc.text(m.name || "-", 26, memberY);
          doc.text(m.relation || "-", 80, memberY);
          doc.text(`${m.age || "-"} yrs / ${m.gender || "-"}`, 120, memberY);
          doc.text(m.aadhaar ? `XXXX-XXXX-${m.aadhaar.slice(-4)}` : "-", 155, memberY);
          memberY += 6;
        }
      });

      // Footer Notice
      doc.setFillColor(254, 242, 242);
      doc.setDrawColor(254, 202, 202);
      doc.roundedRect(15, 246, 180, 18, 2, 2, "FD");

      doc.setTextColor(153, 27, 27);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text("IMPORTANT INSTRUCTIONS FOR CITIZENS:", 18, 251);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(185, 28, 28);
      doc.text("1. Keep this slip safely. Use your generated BPL Card No. and Secret Password to log in at the citizen portal.", 18, 256);
      doc.text("2. Physical verification will be conducted by your assigned Area Officer prior to initial quota disbursement.", 18, 260);

      // Footer timestamp
      doc.setTextColor(mutedGray[0], mutedGray[1], mutedGray[2]);
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "normal");
      doc.text(`Generated on: ${new Date().toLocaleString("en-IN")} • Official NFSA Digital Acknowledgment Slip`, 105, 274, { align: "center" });

      // Save PDF file to trigger download
      const filename = `BPL-Application-Slip-${generatedBplNumber || generatedRefNo || "2026"}.pdf`;
      doc.save(filename);

      // Also open in new window for direct print if supported
      try {
        const blobUrl = doc.output("bloburl");
        const printWindow = window.open(blobUrl, "_blank");
        if (printWindow) {
          printWindow.focus();
        }
      } catch (err) {
        // Blob preview fallback
      }
    } catch (e) {
      console.error("PDF slip generation failed", e);
      window.print();
    }
  };

  // Step Validation Checks
  const isFullNameValid = fullName.trim().length >= 2 && /^[a-zA-Z\s.']{2,50}$/.test(fullName.trim());
  const canProceedStep1 = isFullNameValid && aadhaarNumber.length === 12 && phone.length === 10;
  const canProceedStep2 = district.trim().length >= 2 && pinCode.length === 6;
  const canProceedStep3 = familyMembers.length >= 1 && familyMembers.every((m) => m.name.trim().length >= 2 && /^[a-zA-Z\s.']{2,50}$/.test(m.name.trim()));
  
  // Mandatory docs uploaded
  const mandatoryDocsCount = (Object.values(documents) as UploadedDocument[]).filter((d) => d.required).length;
  const uploadedMandatoryDocsCount = (Object.values(documents) as UploadedDocument[]).filter((d) => d.required && d.file !== null).length;

  return (
    <div
      className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto cursor-pointer"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl border border-slate-100 overflow-hidden my-4 cursor-default flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950 text-white p-5 shrink-0 flex justify-between items-center border-b border-amber-500/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500/20 border border-amber-500/40 rounded-xl flex items-center justify-center text-amber-400 shrink-0 shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider rounded border border-amber-500/30">
                  Form BPL-101 (NFSA)
                </span>
                <span className="text-[10px] text-slate-400 font-mono">PDS E-GOVERNANCE PORTAL</span>
              </div>
              <h3 className="font-display text-lg font-bold text-white mt-0.5">
                New BPL Ration Card Application
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-white/10 text-slate-300 hover:text-white rounded-xl transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Progress Indicator Bar (if not submitted) */}
        {!isSubmitted && (
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 shrink-0">
            <div className="flex items-center justify-between max-w-3xl mx-auto text-xs">
              {[
                { step: 1, label: "Applicant Details", icon: User },
                { step: 2, label: "Residence & Area", icon: MapPin },
                { step: 3, label: "Family Members", icon: Users },
                { step: 4, label: "Documents Upload", icon: Upload },
                { step: 5, label: "Review & Submit", icon: FileCheck }
              ].map((item, idx) => {
                const IconComp = item.icon;
                const isActive = currentStep === item.step;
                const isDone = currentStep > item.step;

                return (
                  <React.Fragment key={item.step}>
                    <button
                      type="button"
                      onClick={() => {
                        // Allow clicking back to previous steps or next if valid
                        if (item.step < currentStep) setCurrentStep(item.step);
                      }}
                      className={`flex items-center gap-1.5 font-bold transition-all ${
                        isActive
                          ? "text-amber-600 scale-105"
                          : isDone
                          ? "text-emerald-600 cursor-pointer"
                          : "text-slate-400 cursor-not-allowed"
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                          isActive
                            ? "bg-amber-500 text-slate-950 shadow-sm"
                            : isDone
                            ? "bg-emerald-500 text-white"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" /> : item.step}
                      </div>
                      <span className="hidden md:inline">{item.label}</span>
                    </button>
                    {idx < 4 && (
                      <div
                        className={`flex-1 h-0.5 mx-2 ${
                          currentStep > item.step ? "bg-emerald-500" : "bg-slate-200"
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Content Body */}
        <div className="overflow-y-auto p-6 flex-1 text-slate-800 text-xs">
          {serverError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {/* SUBMITTED SUCCESS VIEW */}
          {isSubmitted ? (
            <div className="py-6 px-2 space-y-6 max-w-2xl mx-auto text-center animate-in fade-in zoom-in-95 duration-200">
              <div className="w-16 h-16 bg-emerald-100 border border-emerald-300 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-md">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <span className="px-3 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full text-xs font-bold uppercase tracking-wider">
                  Application Successfully Submitted
                </span>
                <h3 className="text-2xl font-display font-bold text-slate-900 mt-2">
                  New BPL Ration Card Application Received
                </h3>
                <p className="text-slate-500 text-xs mt-1">
                  Your application has been logged into the National Food Security PDS Registry.
                </p>
              </div>

              {/* Acknowledgement Box */}
              <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 text-left space-y-4 shadow-lg">
                <div className="flex justify-between items-start border-b border-slate-800 pb-3">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider block">
                      Application Reference Number
                    </span>
                    <span className="text-lg font-bold font-mono text-amber-400">
                      {generatedRefNo}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 bg-amber-500/20 text-amber-300 text-[11px] font-bold rounded-lg border border-amber-500/30">
                    Pending Verification
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 text-[10px] uppercase block font-semibold">Primary Applicant</span>
                    <span className="font-bold text-white text-sm">{fullName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] uppercase block font-semibold">Generated BPL Card No.</span>
                    <span className="font-mono font-bold text-amber-300 text-sm">{generatedBplNumber}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] uppercase block font-semibold">Jurisdiction District</span>
                    <span className="font-semibold text-slate-200">{district || "Bengaluru Urban"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] uppercase block font-semibold">Family Members Count</span>
                    <span className="font-semibold text-slate-200">{familyMembers.length} Members</span>
                  </div>
                </div>

                {/* Assigned Officer */}
                {(() => {
                  const off = officers.find((o) => o.id === selectedOfficerId) || officers[0];
                  if (!off) return null;
                  return (
                    <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold">Assigned Verification Officer</span>
                          <span className="font-bold text-white">{off.name} ({off.locality})</span>
                        </div>
                      </div>
                      <span className="text-slate-400 font-mono text-[11px]">+91 {off.phone}</span>
                    </div>
                  );
                })()}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={handlePrintSlip}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  Print Application Slip
                </button>
                <button
                  type="button"
                  onClick={() => onSuccess(generatedBplNumber)}
                  className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl transition-all shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <User className="w-4 h-4" />
                  Go to Customer Login
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitApplication} className="space-y-6">
              {/* STEP 1: APPLICANT & INCOME DETAILS */}
              {currentStep === 1 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                        <User className="w-4 h-4 text-amber-600" />
                        1. Primary Applicant & Livelihood Details
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Enter personal and economic credentials for BPL eligibility check.
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      Step 1 of 5
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Full Name of Primary Applicant *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={50}
                        placeholder="e.g. Ramesh Kumar"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value.replace(/[^a-zA-Z\s.']/g, ""))}
                        className={`w-full px-3.5 py-2.5 border rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 text-slate-900 font-semibold ${
                          fullName && !isFullNameValid ? "border-red-300 focus:ring-red-500/30" : "border-slate-200 focus:ring-amber-500/30"
                        }`}
                      />
                      {fullName && !isFullNameValid && (
                        <p className="text-[10px] text-red-500 mt-1">Name must contain only letters (at least 2 characters)</p>
                      )}
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Aadhaar Number (12 Digits) *
                      </label>
                      <input
                        type="text"
                        maxLength={12}
                        required
                        placeholder="12-digit Aadhaar Card Number"
                        value={aadhaarNumber}
                        onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, ""))}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 font-mono font-bold text-slate-900"
                      />
                      {aadhaarNumber && aadhaarNumber.length !== 12 && (
                        <p className="text-[10px] text-red-500 mt-1">Must be exactly 12 digits</p>
                      )}
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Mobile Number (10 Digits) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-3.5 text-slate-500 font-bold font-mono text-xs">+91</span>
                        <input
                          type="text"
                          maxLength={10}
                          required
                          placeholder="10-digit primary phone"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                          className="w-full pl-11 pr-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 font-mono font-bold text-slate-900"
                        />
                      </div>
                      {phone && phone.length !== 10 && (
                        <p className="text-[10px] text-red-500 mt-1 font-semibold">Must be exactly 10 digits</p>
                      )}
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        placeholder="e.g. ramesh@gmail.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                        <span>Date of Birth</span>
                        {dob && calculateAgeFromDob(dob) !== null && (
                          <span className="text-[10px] font-extrabold text-blue-900 bg-blue-100/90 px-2.5 py-0.5 rounded-md border border-blue-200">
                            Calculated Age: {calculateAgeFromDob(dob)} Yrs
                          </span>
                        )}
                      </label>
                      <input
                        type="date"
                        min="1900-01-01"
                        max={new Date().toISOString().split("T")[0]}
                        value={dob}
                        onChange={(e) => {
                          const selectedDob = sanitizeDateInput(e.target.value);
                          setDob(selectedDob);
                          const computedAge = calculateAgeFromDob(selectedDob);
                          if (computedAge !== null) {
                            setFamilyMembers((prev) => {
                              if (prev.length === 0) return prev;
                              const updated = [...prev];
                              updated[0] = { ...updated[0], age: computedAge.toString(), dob: selectedDob };
                              return updated;
                            });
                          }
                        }}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      />
                      {dob && calculateAgeFromDob(dob) !== null && (
                        <p className="text-[10px] text-emerald-700 font-bold mt-1 flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                          Automatically calculated age: <strong>{calculateAgeFromDob(dob)} years old</strong>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Gender</label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      >
                        <option value="">Select Gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Third Gender">Third Gender / Other</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Total Annual Family Income (₹) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold">₹</span>
                        <input
                          type="number"
                          placeholder="e.g. 75000"
                          value={annualIncome}
                          onChange={(e) => setAnnualIncome(e.target.value)}
                          className="w-full pl-8 pr-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-bold font-mono"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Note: BPL eligibility criterion mandates family income &lt; ₹1,20,000 / year.
                      </p>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Primary Occupation / Livelihood Source
                      </label>
                      <select
                        value={occupation}
                        onChange={(e) => setOccupation(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      >
                        <option value="">Select Primary Source</option>
                        <option value="Daily Wage Laborer">Daily Wage Laborer</option>
                        <option value="Marginal Farmer">Small / Marginal Farmer</option>
                        <option value="Domestic Worker">Domestic Worker</option>
                        <option value="Street Vendor / Artisan">Street Vendor / Artisan</option>
                        <option value="Unemployed / Senior Citizen">Unemployed / Senior Citizen</option>
                        <option value="Other">Other Low Income Occupation</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Social Category / Community
                      </label>
                      <select
                        value={casteCategory}
                        onChange={(e) => setCasteCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      >
                        <option value="General">General Category</option>
                        <option value="OBC">Other Backward Class (OBC)</option>
                        <option value="SC">Scheduled Caste (SC)</option>
                        <option value="ST">Scheduled Tribe (ST)</option>
                        <option value="Minorities">Minorities</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: RESIDENCE & JURISDICTION ADDRESS */}
              {currentStep === 2 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-amber-600" />
                        2. Residential Address & Rations Jurisdiction
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Address helps map your account to the nearest godown & area ration officer.
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      Step 2 of 5
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        House / Door No. & Building Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. #42, Green Avenue"
                        value={houseNo}
                        onChange={(e) => setHouseNo(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Street / Locality / Ward
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Main Street, Ward No. 12"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">District *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Bengaluru Urban"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Taluk / Sub-Division</label>
                      <input
                        type="text"
                        placeholder="e.g. KR Puram Hobli"
                        value={taluk}
                        onChange={(e) => setTaluk(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Village / Gram Panchayat / Town
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Krishnarajapuram"
                        value={village}
                        onChange={(e) => setVillage(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">PIN Code (6 Digits) *</label>
                      <input
                        type="text"
                        maxLength={6}
                        required
                        placeholder="e.g. 560036"
                        value={pinCode}
                        onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ""))}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 font-mono font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Ration Officer Selection Box */}
                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <label className="block font-bold text-slate-800 text-xs">
                      Select Authorized Area Ration Office / Jurisdiction *
                    </label>
                    <select
                      value={selectedOfficerId}
                      onChange={(e) => {
                        setSelectedOfficerId(e.target.value);
                        setIsOfficerManuallySelected(true);
                      }}
                      className="w-full px-3.5 py-2.5 border border-amber-300 rounded-xl bg-amber-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 font-bold text-slate-900 cursor-pointer"
                    >
                      {officers.map((off) => (
                        <option key={off.id} value={off.id}>
                          📍 {off.locality} — District: {off.district} (Officer: {off.name})
                        </option>
                      ))}
                    </select>

                    {/* Selected Officer Details Card */}
                    {(() => {
                      const currentOfficer = officers.find((o) => o.id === selectedOfficerId) || officers[0];
                      if (!currentOfficer) return null;
                      return (
                        <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-2 shadow-sm">
                          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                            <div className="flex items-center gap-2">
                              <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
                              <div>
                                <span className="text-[10px] text-slate-400 uppercase font-bold block">Assigned Officer</span>
                                <h5 className="font-bold text-sm text-white">{currentOfficer.name}</h5>
                              </div>
                            </div>
                            <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 text-[10px] font-bold rounded-full border border-amber-500/30 uppercase">
                              Official Jurisdiction
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1 text-slate-300">
                            <div>
                              <span className="text-[10px] text-slate-400 block font-semibold">Center Area</span>
                              <span className="font-bold text-white">{currentOfficer.locality}, {currentOfficer.district}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-semibold">Official Phone</span>
                              <span className="font-mono text-white">+91 {currentOfficer.phone}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* STEP 3: FAMILY MEMBERS DETAILS */}
              {currentStep === 3 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Users className="w-4 h-4 text-amber-600" />
                        3. Family Composition & Member Details
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Add all dependent family members residing under the same household for monthly foodgrain quota calculation.
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      Step 3 of 5
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Head of Family Name *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={50}
                        placeholder="e.g. Ramesh Kumar"
                        value={familyHeadName}
                        onChange={(e) => setFamilyHeadName(e.target.value.replace(/[^a-zA-Z\s.']/g, ""))}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-900 font-bold"
                      />
                    </div>
                    <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Calculated Grain Quota</span>
                        <span className="text-sm font-bold text-amber-700">
                          {familyMembers.length * 5}kg Rice + {familyMembers.length * 3}kg Wheat + {familyMembers.length * 4}kg Ragi / month
                        </span>
                      </div>
                      <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 text-[11px] font-bold rounded-lg border border-emerald-200">
                        {familyMembers.length} Members Listed
                      </span>
                    </div>
                  </div>

                  {/* Family Members Dynamic Table */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <h5 className="font-bold text-slate-800 text-xs">Family Members List</h5>
                      <button
                        type="button"
                        onClick={handleAddMember}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shadow-xs cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Member
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {familyMembers.map((member, index) => (
                        <div
                          key={member.id}
                          className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-amber-700 text-xs flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center text-[10px] font-extrabold">
                                #{index + 1}
                              </span>
                              {index === 0 ? "Head of Family" : `Dependent Member ${index}`}
                            </span>
                            {index > 0 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(member.id)}
                                className="p-1 text-slate-400 hover:text-red-600 rounded-lg transition-all cursor-pointer"
                                title="Remove Member"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
                            <div className="sm:col-span-1">
                              <label className="block text-[10px] text-slate-400 font-bold mb-1">Member Name *</label>
                              <input
                                type="text"
                                maxLength={50}
                                placeholder="Full Name"
                                value={member.name}
                                onChange={(e) => handleUpdateMember(member.id, "name", e.target.value.replace(/[^a-zA-Z\s.']/g, ""))}
                                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-slate-400 font-bold mb-1">Relation to Head</label>
                              <select
                                value={member.relation}
                                onChange={(e) => handleUpdateMember(member.id, "relation", e.target.value)}
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-amber-500"
                              >
                                <option value="Self / Head">Self / Head</option>
                                <option value="Spouse">Spouse</option>
                                <option value="Son">Son</option>
                                <option value="Daughter">Daughter</option>
                                <option value="Father">Father</option>
                                <option value="Mother">Mother</option>
                                <option value="Other">Other Dependent</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] text-slate-400 font-bold mb-1">Date of Birth</label>
                              <input
                                type="date"
                                min="1900-01-01"
                                max={new Date().toISOString().split("T")[0]}
                                value={member.dob || ""}
                                onChange={(e) => handleUpdateMember(member.id, "dob", sanitizeDateInput(e.target.value))}
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-amber-500 text-[11px]"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-slate-400 font-bold mb-1 flex items-center justify-between">
                                <span>Age (Yrs)</span>
                                {member.dob && calculateAgeFromDob(member.dob) !== null && (
                                  <span className="text-[9px] text-emerald-700 font-extrabold bg-emerald-50 px-1 rounded border border-emerald-200">
                                    Auto
                                  </span>
                                )}
                              </label>
                              <input
                                type="number"
                                placeholder="Age in Yrs"
                                value={member.age}
                                onChange={(e) => handleUpdateMember(member.id, "age", e.target.value)}
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-slate-800 font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] text-slate-400 font-bold mb-1">Aadhaar No. (Optional)</label>
                              <input
                                type="text"
                                maxLength={12}
                                placeholder="12-digit Aadhaar"
                                value={member.aadhaar}
                                onChange={(e) => handleUpdateMember(member.id, "aadhaar", e.target.value.replace(/\D/g, ""))}
                                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-slate-800 font-mono text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-500"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: REQUIRED DOCUMENTS UPLOAD & CHECKLIST */}
              {currentStep === 4 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Upload className="w-4 h-4 text-amber-600" />
                        4. Mandatory Supporting Documents Checklist & Uploads
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Attach required clear scanned copies or clear photos (PDF, JPG, PNG under 5MB).
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      {uploadedMandatoryDocsCount}/{mandatoryDocsCount} Required Uploaded
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(Object.entries(documents) as [string, UploadedDocument][]).map(([key, doc]) => {
                      const isUploaded = doc.file !== null;
                      const isDragActive = dragActiveDoc === key;

                      return (
                        <div
                          key={key}
                          className={`p-4 rounded-xl border transition-all ${
                            isUploaded
                              ? "bg-emerald-50/40 border-emerald-300"
                              : doc.required
                              ? "bg-white border-slate-200 hover:border-amber-300"
                              : "bg-slate-50/60 border-slate-200"
                          }`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <h5 className="font-bold text-slate-900 text-xs">{doc.name}</h5>
                                {doc.required ? (
                                  <span className="text-[9px] font-extrabold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                                    Mandatory *
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                    Optional
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-500 mt-0.5">{doc.description}</p>
                            </div>
                            {isUploaded && (
                              <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>

                          {/* Upload Area */}
                          <div
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDragActiveDoc(key);
                            }}
                            onDragLeave={(e) => {
                              e.preventDefault();
                              setDragActiveDoc(null);
                            }}
                            onDrop={(e) => handleDropDoc(e, key)}
                            onClick={() => document.getElementById(`file-input-${key}`)?.click()}
                            className={`border-2 border-dashed rounded-xl p-3 text-center cursor-pointer transition-all ${
                              isDragActive
                                ? "border-amber-500 bg-amber-50/60"
                                : isUploaded
                                ? "border-emerald-300 bg-white"
                                : "border-slate-200 hover:border-amber-400 bg-slate-50"
                            }`}
                          >
                            <input
                              type="file"
                              id={`file-input-${key}`}
                              className="hidden"
                              accept="image/*,application/pdf"
                              onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  handleFileSelect(key, e.target.files[0]);
                                }
                              }}
                            />

                            {isUploaded ? (
                              <div className="flex items-center justify-between text-left px-1">
                                <div className="flex items-center gap-2.5 overflow-hidden">
                                  {doc.dataUrl && (doc.fileType?.startsWith("image/") || doc.dataUrl.startsWith("data:image/")) ? (
                                    <img
                                      src={doc.dataUrl}
                                      alt={doc.name}
                                      className="w-10 h-10 object-cover rounded-lg border border-emerald-300 shrink-0 shadow-xs"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded-lg bg-emerald-100 border border-emerald-300 flex items-center justify-center shrink-0">
                                      <FileCheck className="w-5 h-5 text-emerald-700" />
                                    </div>
                                  )}
                                  <div className="truncate">
                                    <p className="font-bold text-emerald-950 text-[11px] truncate">
                                      {doc.fileName || doc.file?.name}
                                    </p>
                                    <p className="text-[9px] text-emerald-700 font-medium">
                                      {((doc.fileSize || doc.file?.size || 0) / 1024).toFixed(1)} KB • {doc.fileType?.includes("pdf") ? "PDF" : "Image"} Uploaded
                                    </p>
                                  </div>
                                </div>
                                <span className="text-[10px] font-bold text-blue-900 hover:text-blue-700 bg-white px-2 py-1 rounded-md border border-slate-200 shadow-2xs shrink-0">
                                  Replace
                                </span>
                              </div>
                            ) : (
                              <div className="space-y-1 py-1">
                                <Upload className="w-5 h-5 text-slate-400 mx-auto" />
                                <p className="font-semibold text-slate-700 text-[11px]">
                                  Click or Drag & Drop File
                                </p>
                                <p className="text-[9px] text-slate-400">PDF, JPG, PNG (Max 5MB)</p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 5: REVIEW, CREDENTIALS & DECLARATION */}
              {currentStep === 5 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                        <FileCheck className="w-4 h-4 text-amber-600" />
                        5. Review Application & Final Declaration
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Review application summary and accept final declaration to submit.
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      Final Step
                    </span>
                  </div>

                  {/* Summary Review Card */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <h5 className="font-bold text-slate-900 text-xs">Application Details Summary</h5>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs bg-slate-50 p-3 rounded-lg">
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Applicant</span>
                        <span className="font-bold text-slate-800">{fullName}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Aadhaar No.</span>
                        <span className="font-mono font-bold text-slate-800">{aadhaarNumber}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">District</span>
                        <span className="font-bold text-slate-800">{district}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">Uploaded Docs</span>
                        <span className="font-bold text-emerald-700">{uploadedMandatoryDocsCount} Files Attached</span>
                      </div>
                    </div>
                  </div>

                  {/* Legal Declaration Checkbox */}
                  <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-200">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isDeclared}
                        onChange={(e) => setIsDeclared(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500 shrink-0 cursor-pointer"
                      />
                      <span className="text-slate-700 font-semibold text-[11px] leading-relaxed">
                        I hereby declare under penalty of law that all the information provided above is true and correct to the best of my knowledge. My household total annual income is below the prescribed BPL threshold limits (&lt; ₹1,20,000). I authorize the PDS Ministry and Area Officer to verify my details with national databases.
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Navigation Footer */}
              <div className="flex justify-between items-center pt-4 border-t border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (currentStep > 1) setCurrentStep(currentStep - 1);
                    else onClose();
                  }}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  {currentStep === 1 ? "Cancel" : "Previous Step"}
                </button>

                {currentStep < 5 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentStep(currentStep + 1)}
                    disabled={
                      (currentStep === 1 && !canProceedStep1) ||
                      (currentStep === 2 && !canProceedStep2) ||
                      (currentStep === 3 && !canProceedStep3) ||
                      (currentStep === 4 && uploadedMandatoryDocsCount < mandatoryDocsCount)
                    }
                    className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    Next Step
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={loading || !isDeclared}
                    className="px-7 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-slate-950 font-bold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-amber-500/20 cursor-pointer flex items-center gap-2"
                  >
                    {loading ? (
                      <span>Submitting Application...</span>
                    ) : (
                      <>
                        <FileCheck className="w-4 h-4 text-slate-950" />
                        Submit BPL Card Application
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
