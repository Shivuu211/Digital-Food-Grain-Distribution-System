import React, { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";
import { 
  CreditCard, 
  User, 
  CheckCircle2, 
  XCircle, 
  QrCode, 
  Download, 
  Printer, 
  Eye, 
  ShieldCheck, 
  Package, 
  Users, 
  MapPin, 
  Phone, 
  Calendar, 
  FileText,
  X,
  Sparkles,
  Info
} from "lucide-react";
import { Customer } from "../types";

interface DigitalRationCardProps {
  customer: Customer | any;
  officerName?: string;
  onViewHistory?: () => void;
  showQuotaDetails?: boolean;
}

export default function DigitalRationCard({
  customer,
  officerName,
  onViewHistory,
  showQuotaDetails = true,
}: DigitalRationCardProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [showDetailsModal, setShowDetailsModal] = useState<boolean>(false);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Clean & deduplicate family members list to avoid duplicate head or member entries
  const displayMembers = React.useMemo(() => {
    const rawMembers = customer?.familyMembers || [];
    const uniqueMembers: any[] = [];
    const seenNames = new Set<string>();

    for (const m of rawMembers) {
      const norm = m.name?.toLowerCase().trim();
      if (norm && !seenNames.has(norm)) {
        seenNames.add(norm);
        uniqueMembers.push(m);
      }
    }

    // Check if head of household is already represented
    const hasHead = uniqueMembers.some((m: any) =>
      m.name?.toLowerCase().trim() === customer?.name?.toLowerCase().trim() ||
      m.relation?.toLowerCase().includes("self") ||
      m.relation?.toLowerCase().includes("head")
    );

    if (!hasHead && customer?.name) {
      return [
        {
          name: customer.name,
          age: "-",
          relation: "Self / Head",
        },
        ...uniqueMembers,
      ];
    }

    return uniqueMembers;
  }, [customer?.familyMembers, customer?.name]);

  const cardType = customer?.cardType || "BPL";
  const familyCount = displayMembers.length || 1;
  const assignedOfficer = officerName || customer?.areaOfficerName || "Area Ration Officer";
  const areaName = customer?.village || customer?.locality || customer?.address?.split(",")[0] || customer?.district || "Area Zone";

  // Monthly Ration Quota based on family size and card allotment
  const quota = {
    rice: (customer?.rationAllotment?.rice || 5) * familyCount,
    wheat: (customer?.rationAllotment?.wheat || 3) * familyCount,
    fingerMillet: (customer?.rationAllotment?.fingerMillet || 4) * familyCount,
  };

  // QR Code Content Payload
  const qrData = JSON.stringify({
    cardNumber: customer?.bplCardNumber || "RC2026001234",
    customerId: customer?.id || "",
    name: customer?.name || "",
    cardType: cardType,
    area: areaName,
    status: customer?.isActive !== false ? "Active" : "Inactive",
    aadhaar: customer?.aadhaarNumber ? `XXXX-XXXX-${customer.aadhaarNumber.slice(-4)}` : "Verified",
    issueDate: "2024-01-01"
  });

  useEffect(() => {
    QRCode.toDataURL(qrData, {
      width: 200,
      margin: 1,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => setQrCodeUrl(url))
      .catch((err) => console.error("Failed to generate QR code", err));
  }, [qrData]);

  // Handle Printing
  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      window.print();
      return;
    }

    const cardHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Digital Ration Card - ${customer?.bplCardNumber}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 20px; background: #f8fafc; color: #0f172a; }
            .card-box { width: 500px; margin: 0 auto; border: 2px solid #1e3a8a; border-radius: 16px; background: #ffffff; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #1e3a8a, #1e40af); color: #ffffff; padding: 16px; text-align: center; border-bottom: 3px solid #f59e0b; }
            .header h2 { margin: 0; font-size: 18px; letter-spacing: 1px; text-transform: uppercase; }
            .header p { margin: 4px 0 0; font-size: 11px; opacity: 0.8; }
            .body { padding: 20px; display: flex; gap: 20px; }
            .details { flex: 1; }
            .row { margin-bottom: 10px; display: flex; justify-content: space-between; font-size: 13px; border-bottom: 1px dashed #e2e8f0; padding-bottom: 4px; }
            .label { color: #64748b; font-weight: 600; text-transform: uppercase; font-size: 10px; }
            .val { font-weight: 700; color: #0f172a; }
            .qr-side { text-align: center; width: 130px; }
            .qr-img { width: 120px; height: 120px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 4px; }
            .status { display: inline-block; padding: 4px 10px; border-radius: 20px; font-weight: bold; font-size: 11px; margin-top: 8px; }
            .active { background: #dcfce7; color: #166534; }
            .quota-box { background: #f1f5f9; padding: 12px; margin: 0 20px 20px; border-radius: 10px; font-size: 12px; }
            .quota-title { font-weight: bold; margin-bottom: 6px; color: #1e3a8a; }
            .footer { background: #f8fafc; padding: 10px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
          </style>
        </head>
        <body>
          <div class="card-box">
            <div class="header">
              <h2>National Food Security Portal</h2>
              <p>Government Public Distribution System - Digital Smart Card</p>
            </div>
            <div class="body">
              <div class="details">
                <div class="row"><span class="label">Card Number</span><span class="val" style="font-family: monospace;">${customer?.bplCardNumber || "BPL6361"}</span></div>
                <div class="row"><span class="label">Card Holder</span><span class="val">${customer?.name || "Cardholder"}</span></div>
                <div class="row"><span class="label">Card Type</span><span class="val">${cardType}</span></div>
                <div class="row"><span class="label">Family Size</span><span class="val">${familyCount} Members</span></div>
                <div class="row"><span class="label">Area / Locality</span><span class="val">${areaName}</span></div>
                <div class="row"><span class="label">Assigned Officer</span><span class="val">${assignedOfficer}</span></div>
                <div class="row"><span class="label">Mobile No</span><span class="val">${customer?.phone || "-"}</span></div>
                <div class="row"><span class="label">Status</span><span class="val" style="color: #16a34a;">Active ✅</span></div>
              </div>
              <div class="qr-side">
                ${qrCodeUrl ? `<img src="${qrCodeUrl}" class="qr-img" />` : ''}
                <div style="font-size: 9px; color: #64748b; margin-top: 4px;">Scannable QR Verification</div>
              </div>
            </div>
            <div class="quota-box">
              <div class="quota-title">🌾 Approved Monthly Ration Allocation (${familyCount} Persons)</div>
              <div>• Rice: <strong>${quota.rice} KG</strong> &nbsp;|&nbsp; • Wheat: <strong>${quota.wheat} KG</strong> &nbsp;|&nbsp; • Ragi/Millets: <strong>${quota.fingerMillet} KG</strong></div>
            </div>
            <div class="footer">
              Valid across all Authorised Fair Price Shops (FPS) & Direct Distribution Outlets.
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(cardHtml);
    printWindow.document.close();
  };

  // Handle PNG Image Download
  const handleDownloadCard = () => {
    if (!qrCodeUrl) return;
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background Gradient
    const gradient = ctx.createLinearGradient(0, 0, 600, 360);
    gradient.addColorStop(0, "#0f172a");
    gradient.addColorStop(0.5, "#1e3a8a");
    gradient.addColorStop(1, "#1e1b4b");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 600, 360);

    // Decorative Header Bar
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(0, 0, 600, 8);

    // Header Text
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("NATIONAL FOOD SECURITY PORTAL", 24, 38);
    ctx.fillStyle = "#93c5fd";
    ctx.font = "11px sans-serif";
    ctx.fillText("GOVERNMENT DIGITAL RATION SMART CARD", 24, 56);

    // Chip Visual
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(24, 75, 45, 32);
    ctx.strokeStyle = "#b45309";
    ctx.strokeRect(24, 75, 45, 32);

    // Status Pill
    ctx.fillStyle = "#166534";
    ctx.beginPath();
    ctx.roundRect(470, 28, 100, 26, 13);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText("ACTIVE ✅", 490, 45);

    // Main Details
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "10px sans-serif";
    ctx.fillText("CARD NUMBER", 24, 130);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px monospace";
    ctx.fillText(customer?.bplCardNumber || "BPL6361", 24, 150);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "10px sans-serif";
    ctx.fillText("BENEFICIARY NAME", 24, 178);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(customer?.name || "Beneficiary", 24, 196);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "10px sans-serif";
    ctx.fillText("CARD TYPE / FAMILY SIZE", 24, 224);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(`${cardType} Card  |  ${familyCount} Family Members`, 24, 242);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "10px sans-serif";
    ctx.fillText("AREA / OFFICER", 24, 270);
    ctx.fillStyle = "#ffffff";
    ctx.font = "12px sans-serif";
    ctx.fillText(`${areaName} (Officer: ${assignedOfficer})`, 24, 288);

    // Draw QR Code Image
    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 430, 110, 140, 140);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "9px sans-serif";
      ctx.fillText("Scannable Smart QR", 455, 265);

      ctx.fillStyle = "#64748b";
      ctx.font = "10px sans-serif";
      ctx.fillText("Official Digital Proof • Public Food Security System", 24, 335);

      const a = document.createElement("a");
      a.download = `Digital_Ration_Card_${customer?.bplCardNumber || "RC"}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    };
    qrImg.src = qrCodeUrl;
  };

  return (
    <div className="space-y-6">
      {/* Visual Smart Card Container */}
      <div 
        ref={cardRef} 
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white p-6 md:p-8 shadow-xl border border-blue-800/50 hover:shadow-2xl transition-all duration-300"
      >
        {/* Card Background Pattern Effects */}
        <div className="absolute -right-16 -bottom-16 w-64 h-64 bg-blue-600/10 rounded-full blur-2xl pointer-events-none" />

        
        {/* Top Header Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-blue-800/60 relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg text-slate-950 font-black">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xs md:text-sm tracking-wider uppercase text-amber-400">
                  National Food Security Portal
                </span>
                <span className="text-[10px] bg-blue-800/80 text-blue-200 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest border border-blue-700/50">
                  Govt. Approved
                </span>
              </div>
              <h3 className="text-base md:text-lg font-bold text-white tracking-tight">
                DIGITAL RATION SMART CARD
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow-inner ${
              customer?.isActive !== false 
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" 
                : "bg-red-500/20 text-red-300 border border-red-500/30"
            }`}>
              {customer?.isActive !== false ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Active Card ✅
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5 text-red-400" />
                  Inactive ❌
                </>
              )}
            </span>
          </div>
        </div>

        {/* Card Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10 items-center">
          {/* Left Details */}
          <div className="lg:col-span-8 space-y-4">
            {/* Smart Chip & Card Number */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-9 bg-gradient-to-tr from-amber-300 via-amber-400 to-yellow-200 rounded-md border border-amber-600/40 shadow-inner flex flex-col justify-between p-1">
                  <div className="w-full h-1 bg-amber-700/30 rounded" />
                  <div className="w-2/3 h-1 bg-amber-700/30 rounded" />
                </div>
                <div>
                  <span className="text-[10px] text-blue-300 uppercase tracking-widest font-bold block">
                    CARD NUMBER
                  </span>
                  <span className="font-mono text-xl md:text-2xl font-black tracking-wider text-white">
                    {customer?.bplCardNumber || "RC2026001234"}
                  </span>
                </div>
              </div>
            </div>

            {/* Key Beneficiary Info */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2">
              <div className="bg-blue-900/40 border border-blue-800/40 rounded-xl p-3">
                <span className="text-[10px] text-blue-300 uppercase font-bold block">Beneficiary Name</span>
                <span className="text-sm md:text-base font-bold text-white truncate block">{customer?.name || "Cardholder"}</span>
              </div>

              <div className="bg-blue-900/40 border border-blue-800/40 rounded-xl p-3">
                <span className="text-[10px] text-blue-300 uppercase font-bold block">Card Category</span>
                <span className="text-sm md:text-base font-bold text-amber-300 block">{cardType} Card</span>
              </div>

              <div className="bg-blue-900/40 border border-blue-800/40 rounded-xl p-3">
                <span className="text-[10px] text-blue-300 uppercase font-bold block">Family Members</span>
                <span className="text-sm md:text-base font-bold text-white block">{familyCount} Registered</span>
              </div>

              <div className="bg-blue-900/40 border border-blue-800/40 rounded-xl p-3">
                <span className="text-[10px] text-blue-300 uppercase font-bold block">Area / Locality</span>
                <span className="text-xs md:text-sm font-semibold text-white truncate block">{areaName}</span>
              </div>

              <div className="bg-blue-900/40 border border-blue-800/40 rounded-xl p-3">
                <span className="text-[10px] text-blue-300 uppercase font-bold block">Assigned Officer</span>
                <span className="text-xs md:text-sm font-semibold text-white truncate block">{assignedOfficer}</span>
              </div>

              <div className="bg-blue-900/40 border border-blue-800/40 rounded-xl p-3">
                <span className="text-[10px] text-blue-300 uppercase font-bold block">Mobile Number</span>
                <span className="text-xs md:text-sm font-mono font-semibold text-white block">{customer?.phone || "-"}</span>
              </div>
            </div>
          </div>

          {/* Right QR Code Display */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-2xl p-4 text-center backdrop-blur-sm">
            <div 
              onClick={() => setShowQrModal(true)}
              className="bg-white p-2.5 rounded-xl shadow-lg cursor-pointer hover:scale-105 transition-transform duration-200 group relative"
            >
              {qrCodeUrl ? (
                <img src={qrCodeUrl} alt="Ration Card QR" className="w-32 h-32 md:w-36 md:h-36 object-contain" />
              ) : (
                <div className="w-32 h-32 bg-slate-200 animate-pulse rounded-lg flex items-center justify-center">
                  <QrCode className="w-10 h-10 text-slate-400" />
                </div>
              )}
              <div className="absolute inset-0 bg-blue-900/80 rounded-xl opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-xs font-bold transition-opacity">
                <Eye className="w-6 h-6 mb-1 text-amber-400" />
                Enlarge QR Code
              </div>
            </div>
            <p className="text-[11px] font-semibold text-blue-200 mt-2 flex items-center justify-center gap-1">
              <QrCode className="w-3.5 h-3.5 text-amber-400" />
              Scan at Distribution Counter
            </p>
            <span className="text-[9px] text-blue-300/80 mt-0.5">Instant Officer Verification Code</span>
          </div>
        </div>

        {/* Action Bar */}
        <div className="mt-6 pt-4 border-t border-blue-800/60 flex flex-wrap items-center justify-between gap-3 relative z-10 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDetailsModal(true)}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              View Details
            </button>

            <button
              type="button"
              onClick={handleDownloadCard}
              className="px-4 py-2 bg-blue-800 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-blue-300" />
              Download Card (PNG)
            </button>
          </div>

          {onViewHistory && (
            <button
              onClick={onViewHistory}
              className="px-3.5 py-2 text-xs font-bold text-amber-300 hover:text-amber-200 hover:bg-white/5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ml-auto"
            >
              <FileText className="w-4 h-4" />
              Distribution History &rarr;
            </button>
          )}
        </div>
      </div>

      {/* Approved Monthly Ration Quota Section */}
      {showQuotaDetails && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div>
              <h4 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Package className="w-5 h-5 text-blue-900" />
                Monthly Approved Allocation Quota
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatically calculated based on your <strong>{cardType} Card</strong> & <strong>{familyCount} Registered Family Member(s)</strong>.
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 bg-blue-50 text-blue-900 rounded-full border border-blue-100">
              Per Month Cycle
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/80 rounded-xl p-4 flex items-center justify-between shadow-xs">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider block text-[#78350f] quota-card-heading-rice">Rice Quota 🌾</span>
                <span className="text-2xl font-black text-[#111827] mt-1 block tracking-tight quota-card-value">
                  {quota.rice} <span className="text-sm font-bold text-[#111827] quota-card-unit">KG</span>
                </span>
                <span className="text-xs font-semibold text-[#334155] mt-0.5 block quota-card-subtext">5 KG per member</span>
              </div>
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-lg shrink-0">
                🌾
              </div>
            </div>

            <div className="bg-gradient-to-br from-yellow-50 to-amber-50 border border-yellow-200/80 rounded-xl p-4 flex items-center justify-between shadow-xs">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider block text-[#713f12] quota-card-heading-wheat">Wheat Quota 🥖</span>
                <span className="text-2xl font-black text-[#111827] mt-1 block tracking-tight quota-card-value">
                  {quota.wheat} <span className="text-sm font-bold text-[#111827] quota-card-unit">KG</span>
                </span>
                <span className="text-xs font-semibold text-[#334155] mt-0.5 block quota-card-subtext">3 KG per member</span>
              </div>
              <div className="w-10 h-10 rounded-full bg-yellow-100 text-yellow-700 flex items-center justify-center font-bold text-lg shrink-0">
                🌾
              </div>
            </div>

            <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/80 rounded-xl p-4 flex items-center justify-between shadow-xs">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider block text-[#064e3b] quota-card-heading-millet">Ragi / Millet 🥣</span>
                <span className="text-2xl font-black text-[#111827] mt-1 block tracking-tight quota-card-value">
                  {quota.fingerMillet} <span className="text-sm font-bold text-[#111827] quota-card-unit">KG</span>
                </span>
                <span className="text-xs font-semibold text-[#334155] mt-0.5 block quota-card-subtext">4 KG per member</span>
              </div>
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-lg shrink-0">
                🥣
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Card Details Modal */}
      {showDetailsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-900" />
                <h3 className="font-bold text-lg text-slate-900">Digital Ration Smart Card Full Record</h3>
              </div>
              <button 
                onClick={() => setShowDetailsModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-6 text-xs text-slate-700">
              {/* Primary Smart Card Header Box */}
              <div className="bg-slate-900 text-white p-5 rounded-xl space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-amber-400 font-bold uppercase tracking-wider text-[10px]">Ration Card Number</span>
                  <span className="bg-emerald-500/20 text-emerald-300 font-bold px-2.5 py-0.5 rounded-full text-[10px] border border-emerald-500/30">
                    Active Beneficiary
                  </span>
                </div>
                <div className="text-2xl font-mono font-black tracking-widest text-white">
                  {customer?.bplCardNumber || "RC2026001234"}
                </div>
                <div className="grid grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-800">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Card Category</span>
                    <span className="font-bold text-amber-300">{cardType} Card</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Aadhaar Verification</span>
                    <span className="font-mono font-bold text-white">{customer?.aadhaarNumber || "Verified"}</span>
                  </div>
                </div>
              </div>

              {/* Personal & Address Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Beneficiary Full Name</span>
                  <p className="font-bold text-slate-900 text-sm">{customer?.name}</p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Contact Phone</span>
                  <p className="font-bold text-slate-900 text-sm font-mono">{customer?.phone}</p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1 md:col-span-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Full Residential Address</span>
                  <p className="font-semibold text-slate-800">{customer?.address || "-"}</p>
                  <p className="text-[11px] text-slate-500 pt-1">
                    Village: {customer?.village || "-"} | Taluk: {customer?.taluk || "-"} | District: {customer?.district || "-"} | PIN: {customer?.pinCode || "-"}
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Assigned Distribution Officer</span>
                  <p className="font-bold text-blue-900 text-sm">{assignedOfficer}</p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Issue Date</span>
                  <p className="font-semibold text-slate-800">01 January 2024</p>
                </div>
              </div>

              {/* Family Members Table */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-900" />
                  Registered Family Members ({familyCount})
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                      <tr>
                        <th className="p-3">#</th>
                        <th className="p-3">Member Name</th>
                        <th className="p-3">Age</th>
                        <th className="p-3">Relationship</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {displayMembers.map((m: any, idx: number) => {
                        const isHead =
                          m.relation?.toLowerCase().includes("self") ||
                          m.relation?.toLowerCase().includes("head") ||
                          m.name?.toLowerCase().trim() === customer?.name?.toLowerCase().trim() ||
                          idx === 0;

                        return (
                          <tr key={idx} className={isHead ? "bg-blue-50/50" : "hover:bg-slate-50"}>
                            <td className={`p-3 ${isHead ? "font-bold text-blue-900" : "text-slate-400"}`}>{idx + 1}</td>
                            <td className={`p-3 ${isHead ? "font-bold text-slate-900" : "font-semibold text-slate-800"}`}>
                              {m.name}
                            </td>
                            <td className="p-3 text-slate-600">{m.age && m.age !== "-" ? `${m.age} Yrs` : "-"}</td>
                            <td className={`p-3 ${isHead ? "text-blue-900 font-bold" : "text-slate-600"}`}>{m.relation || "Member"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  onClick={() => setShowDetailsModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    handlePrint();
                  }}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Record
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Zoom Modal */}
      {showQrModal && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center space-y-4 shadow-2xl relative">
            <button 
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 bg-blue-50 rounded-2xl text-blue-900 flex items-center justify-center mx-auto">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Beneficiary Verification QR</h3>
              <p className="text-xs text-slate-500 mt-1">Present this QR code to your Area Ration Officer for instant scanning & distribution verification.</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 inline-block shadow-inner">
              {qrCodeUrl && <img src={qrCodeUrl} alt="Ration QR Code" className="w-56 h-56 mx-auto object-contain" />}
            </div>
            <div className="text-xs font-mono font-bold text-blue-900 bg-blue-50 py-2 rounded-xl">
              CARD #: {customer?.bplCardNumber}
            </div>
            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 bg-slate-900 text-white font-bold rounded-xl text-xs hover:bg-slate-800 transition-all cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
