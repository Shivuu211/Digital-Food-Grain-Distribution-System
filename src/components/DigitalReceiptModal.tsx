import React, { useRef, useEffect } from "react";
import { Download, Printer, ShieldCheck, X } from "lucide-react";
import { downloadElementAsPDF } from "../utils/pdfGenerator";
import { formatReceiptGenerationTime, formatReceiptDisbursementDate } from "../utils/dateUtils";

export interface ReceiptData {
  receiptNumber: string;
  distributedDate: string;
  dateFormatted?: string;
  month: string;
  year: number;
  status: string;
  items: {
    rice: number;
    wheat: number;
    fingerMillet: number;
  };
  customer?: {
    name: string;
    bplCardNumber: string;
    phone: string;
    address: string;
    familyMembersCount: number;
    familyMembers?: { name: string; relation: string; age?: number }[];
  } | null;
  officer?: {
    name: string;
    locality: string;
    phone: string;
  } | null;
}

interface DigitalReceiptModalProps {
  receipt: ReceiptData;
  onClose: () => void;
}

export const DigitalReceiptModal: React.FC<DigitalReceiptModalProps> = ({ receipt, onClose }) => {
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleDownloadPDF = async () => {
    if (printRef.current) {
      await downloadElementAsPDF(printRef.current, `Official_Ration_Receipt_${receipt.receiptNumber}.pdf`);
    }
  };

  const handlePrint = async () => {
    // 1. Download PDF file directly
    if (printRef.current) {
      downloadElementAsPDF(printRef.current, `Official_Ration_Receipt_${receipt.receiptNumber}.pdf`).catch(() => {});
    }

    try {
      // 2. Hidden print iframe
      let iframe = document.getElementById("receipt-print-iframe") as HTMLIFrameElement | null;
      if (!iframe) {
        iframe = document.createElement("iframe");
        iframe.id = "receipt-print-iframe";
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0px";
        iframe.style.height = "0px";
        iframe.style.border = "none";
        iframe.style.visibility = "hidden";
        document.body.appendChild(iframe);
      }

      const doc = iframe.contentWindow?.document || iframe.contentDocument;
      const printContent = printRef.current?.innerHTML;

      if (doc && printContent) {
        doc.open();
        doc.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>BPL Smart Ration Distribution Receipt - ${receipt.receiptNumber}</title>
              <style>
                @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap');
                * { box-sizing: border-box; }
                @page { margin: 12mm; size: A4 portrait; }
                body {
                  font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
                  padding: 16px;
                  background: #ffffff !important;
                  color: #111827 !important;
                  margin: 0;
                  -webkit-print-color-adjust: exact;
                  print-color-adjust: exact;
                }
                .receipt-container, #printable-receipt-modal {
                  max-width: 650px;
                  margin: 0 auto;
                  background: #ffffff !important;
                  color: #111827 !important;
                }
                .receipt-header {
                  text-align: center;
                  margin-bottom: 8px;
                }
                .receipt-title, h2 {
                  font-size: 19px !important;
                  font-weight: 900 !important;
                  color: #0f172a !important;
                  text-transform: uppercase !important;
                  margin: 0 0 4px 0 !important;
                  letter-spacing: -0.01em;
                  text-align: center;
                }
                .receipt-subtitle {
                  color: #475569 !important;
                  font-size: 12px !important;
                  font-weight: 600 !important;
                  text-transform: uppercase;
                  letter-spacing: 0.05em;
                  text-align: center;
                  margin: 0 !important;
                }
                .receipt-voucher-wrapper {
                  margin: 14px 0 16px 0;
                  text-align: left;
                }
                .receipt-voucher {
                  display: inline-block;
                  background-color: #ffffff !important;
                  border: 1.5px solid #1e293b !important;
                  color: #0f172a !important;
                  font-weight: 800 !important;
                  font-family: monospace;
                  font-size: 12px;
                  padding: 4px 12px;
                  border-radius: 6px;
                }
                .receipt-meta {
                  display: grid;
                  grid-template-columns: 1fr 1fr;
                  gap: 20px;
                  margin-bottom: 18px;
                  font-size: 12px;
                  line-height: 1.5;
                }
                .receipt-label {
                  font-size: 10px !important;
                  font-weight: 700 !important;
                  color: #64748b !important;
                  text-transform: uppercase !important;
                  letter-spacing: 0.05em;
                  margin-bottom: 2px;
                }
                .receipt-meta > div:last-child .receipt-label {
                  text-align: right;
                }
                .receipt-recipient-name, .receipt-officer-name {
                  font-size: 13.5px !important;
                  font-weight: 800 !important;
                  color: #0f172a !important;
                }
                .receipt-meta > div:last-child .receipt-officer-name {
                  text-align: right;
                }
                .receipt-card-number {
                  color: #1e293b !important;
                  font-size: 12px;
                }
                .receipt-card-number span:last-child {
                  font-family: monospace;
                  font-weight: 700;
                }
                .receipt-address, .receipt-locality, .receipt-cycle {
                  color: #475569 !important;
                  font-size: 11.5px !important;
                }
                .receipt-meta > div:last-child .receipt-locality,
                .receipt-meta > div:last-child .receipt-cycle {
                  text-align: right;
                }
                .receipt-family-box {
                  background-color: #ffffff !important;
                  border: 1px solid #cbd5e1 !important;
                  border-radius: 8px;
                  padding: 10px 14px;
                  margin-top: 6px;
                  margin-bottom: 18px;
                }
                .receipt-family-box > div {
                  border-bottom: 1px solid #e2e8f0;
                  padding: 5px 0;
                }
                .receipt-family-box > div:last-child {
                  border-bottom: none;
                }
                .receipt-family-member {
                  color: #0f172a !important;
                  font-size: 11.5px;
                }
                .receipt-relation {
                  color: #64748b !important;
                  font-size: 10px !important;
                  font-weight: 700;
                  text-transform: uppercase;
                }
                table, .receipt-table {
                  width: 100%;
                  border-collapse: collapse;
                  margin-top: 6px;
                  margin-bottom: 18px;
                  border: 1.5px solid #334155;
                  border-radius: 6px;
                  overflow: hidden;
                }
                th {
                  background-color: #f8fafc !important;
                  text-align: left;
                  padding: 8px 12px;
                  font-size: 10.5px;
                  text-transform: uppercase;
                  color: #0f172a !important;
                  font-weight: 800;
                  border-bottom: 1.5px solid #334155;
                }
                td {
                  padding: 8px 12px;
                  border-bottom: 1px solid #e2e8f0;
                  font-size: 12px;
                  color: #0f172a !important;
                  font-weight: 600;
                }
                tr:last-child td {
                  border-bottom: none;
                }
                td:last-child, th:last-child {
                  text-align: right;
                }
                td:last-child {
                  font-weight: 900;
                  color: #0f172a !important;
                }
                .receipt-footer {
                  border-top: 1.5px dashed #64748b !important;
                  padding-top: 18px;
                  margin-top: 18px;
                  display: flex;
                  justify-content: space-between;
                  align-items: flex-end;
                }
                .receipt-date {
                  font-weight: 800;
                  font-size: 13px;
                  color: #0f172a !important;
                  margin-top: 2px;
                }
                .receipt-sign-box {
                  border-bottom: 1.5px solid #334155 !important;
                  color: #1e293b !important;
                  font-weight: 600;
                  font-style: italic;
                  font-family: serif;
                  font-size: 13px;
                  padding-bottom: 4px;
                  margin-bottom: 4px;
                  text-align: center;
                  min-width: 170px;
                }
                .no-print, button { display: none !important; }
                @media print {
                  body { padding: 0 !important; }
                }
              </style>
            </head>
            <body>
              <div class="receipt-container">
                ${printContent}
              </div>
            </body>
          </html>
        `);
        doc.close();

        setTimeout(() => {
          try {
            iframe?.contentWindow?.focus();
            iframe?.contentWindow?.print();
          } catch (e) {
            window.print();
          }
        }, 300);
        return;
      }
    } catch (e) {
      console.warn("Iframe print failed, calling window.print() directly", e);
    }

    // Direct fallback
    window.print();
  };

  const voucherNo = receipt.receiptNumber || "RCPT10008";
  const recipientName = receipt.customer?.name || "Cardholder";
  const bplCardNo = receipt.customer?.bplCardNumber || "N/A";
  const recipientAddress = receipt.customer?.address || "Indiranagar, Bengaluru";
  const officerName = receipt.officer?.name || "Rajesh Kumar";
  const officerCenter = receipt.officer?.locality || "Indiranagar Sector 4";
  const distributionCycle = `${receipt.month || "June"} ${receipt.year || 2026}`;

  const beneficiaries = (receipt.customer?.familyMembers && receipt.customer.familyMembers.length > 0)
    ? receipt.customer.familyMembers
    : [{ name: recipientName, relation: "Self" }];

  const beneficiaryPairs: any[][] = [];
  for (let i = 0; i < beneficiaries.length; i += 2) {
    beneficiaryPairs.push(beneficiaries.slice(i, i + 2));
  }

  const beneficiaryCount = beneficiaries.length || 1;
  const totalRice = (
    receipt.items?.rice && receipt.items.rice > 0
      ? Number(receipt.items.rice)
      : beneficiaryCount * 5
  ).toFixed(2) + " kg";

  const totalWheat = (
    receipt.items?.wheat && receipt.items.wheat > 0
      ? Number(receipt.items.wheat)
      : beneficiaryCount * 3
  ).toFixed(2) + " kg";

  const totalMillet = (
    receipt.items?.fingerMillet !== undefined && receipt.items.fingerMillet !== null && receipt.items.fingerMillet > 0
      ? Number(receipt.items.fingerMillet)
      : beneficiaryCount * 4
  ).toFixed(2) + " kg";

  const formatRelation = (relation?: string) => {
    if (!relation) return "(BENEFICIARY)";
    const r = relation.trim().toLowerCase();
    if (r === "self" || r === "head" || r === "self (head)") {
      return "(SELF (HEAD))";
    }
    return `(${relation.trim().toUpperCase()})`;
  };

  const disbursementDateTime = formatReceiptDisbursementDate(receipt.distributedDate);
  const generationTime = formatReceiptGenerationTime();

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150 cursor-pointer"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl border border-slate-100 max-h-[90vh] my-auto flex flex-col space-y-4 overflow-hidden cursor-default"
      >
        {/* Top Control Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 flex-shrink-0 no-print">
          <div className="flex items-center gap-2">
            <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">Government Voucher Receipt</h4>
            <span className="px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-[11px] font-bold flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              Verified
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
            title="Close receipt (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PRINTABLE RECEIPT CONTAINER (Scrollable Body) */}
        <div className="overflow-y-auto flex-1 pr-1">
          <div 
            ref={printRef} 
            id="printable-receipt-modal" 
            className="receipt-container p-6 sm:p-8 space-y-6 text-slate-900 dark:text-[#F8FAFC] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl print:border-none print:p-0"
          >
            {/* Top-left area generation date/time */}
            <div className="flex justify-between items-center text-[11px] text-slate-500 dark:text-[#94A3B8] pb-1">
              <span className="font-medium text-slate-500 dark:text-[#94A3B8]">{generationTime}</span>
              <span className="font-mono text-slate-400 dark:text-[#94A3B8] text-[10px] hidden print:inline-block">
                BPL Smart Ration Distribution Receipt - {voucherNo}
              </span>
            </div>

            {/* Receipt Header Banner */}
            <div className="receipt-header text-center pb-2">
              <h2 className="receipt-title text-xl font-display font-black text-slate-950 dark:text-[#F8FAFC] uppercase tracking-tight">
                DEPARTMENT OF FOOD AND CIVIL SUPPLIES
              </h2>
              <p className="receipt-subtitle text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] mt-1 uppercase tracking-wider">
                Government of India • BPL Smart Ration Distribution Receipt
              </p>
            </div>

            {/* Voucher Pill Box - Aligned to Left */}
            <div className="receipt-voucher-wrapper">
              <div className="receipt-voucher inline-flex px-3.5 py-1 bg-white dark:bg-[#1E293B] border-2 border-slate-800 dark:border-slate-600 text-slate-950 dark:text-[#F8FAFC] font-mono text-xs font-bold rounded-md">
                VOUCHER NO: {voucherNo}
              </div>
            </div>

            {/* Customer & Officers metadata block */}
            <div className="receipt-meta grid grid-cols-2 gap-6 text-xs leading-relaxed">
              <div className="receipt-col space-y-1">
                <p className="receipt-label text-slate-500 dark:text-[#94A3B8] font-bold uppercase tracking-wider text-[11px]">
                  RECIPIENT DETAILS
                </p>
                <p className="receipt-recipient-name text-slate-950 dark:text-[#F8FAFC] font-bold text-sm">
                  {recipientName}
                </p>
                <p className="receipt-card-number text-slate-900 dark:text-[#F8FAFC] font-medium">
                  <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">BPL Card: </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">{bplCardNo}</span>
                </p>
                <p className="receipt-address text-slate-600 dark:text-[#CBD5E1] font-medium">
                  Address: {recipientAddress}
                </p>
              </div>
              <div className="receipt-col space-y-1 text-right">
                <p className="receipt-label text-slate-500 dark:text-[#94A3B8] font-bold uppercase tracking-wider text-[11px]">
                  DISBURSED LOCALITY
                </p>
                <p className="receipt-officer-name text-slate-950 dark:text-[#F8FAFC] font-bold text-sm">
                  {officerName}
                </p>
                <p className="receipt-locality text-slate-600 dark:text-[#CBD5E1] font-medium">
                  Center: {officerCenter}
                </p>
                <p className="receipt-cycle text-slate-600 dark:text-[#CBD5E1] font-medium">
                  Cycle: {distributionCycle}
                </p>
              </div>
            </div>

            {/* Family checklist */}
            <div className="receipt-family space-y-2">
              <p className="receipt-label text-slate-600 dark:text-[#94A3B8] font-bold uppercase tracking-wider text-[11px]">
                VERIFIED BENEFICIARIES ({beneficiaries.length})
              </p>
              <div className="receipt-family-box bg-white dark:bg-[#1E293B]/60 rounded-lg p-3 border border-slate-300 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-700 text-xs">
                {beneficiaryPairs.map((pair, rowIndex) => (
                  <div
                    key={rowIndex}
                    className={`grid grid-cols-2 gap-x-8 text-xs py-1.5 ${
                      rowIndex === 0 ? "pt-0" : ""
                    } ${rowIndex === beneficiaryPairs.length - 1 ? "pb-0" : ""}`}
                  >
                    {pair.map((member: any, colIndex: number) => (
                      <div key={colIndex} className="receipt-family-member flex justify-between items-center">
                        <span className="text-slate-900 dark:text-[#F8FAFC] font-semibold">• {member.name}</span>
                        <span className="receipt-relation text-slate-500 dark:text-[#CBD5E1] text-[10px] font-bold tracking-wide uppercase">
                          {formatRelation(member.relation)}
                        </span>
                      </div>
                    ))}
                    {pair.length === 1 && <div />}
                  </div>
                ))}
              </div>
            </div>

            {/* Quantities disbursed list table */}
            <div className="receipt-goods space-y-2">
              <p className="receipt-label text-slate-600 dark:text-[#94A3B8] font-bold uppercase tracking-wider text-[11px]">
                ALLOCATED GOODS DISBURSED
              </p>
              <div className="border border-slate-700 dark:border-slate-700 rounded-md overflow-hidden">
                <table className="receipt-table w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/90 dark:bg-slate-800/90 border-b border-slate-700 dark:border-slate-700 text-slate-950 dark:text-[#CBD5E1] font-black uppercase tracking-wide">
                      <th className="py-2.5 px-3 text-slate-950 dark:text-[#CBD5E1]">ITEM NAME</th>
                      <th className="py-2.5 px-3 text-slate-950 dark:text-[#CBD5E1]">PER PERSON SCALE</th>
                      <th className="py-2.5 px-3 text-right text-slate-950 dark:text-[#CBD5E1]">TOTAL DISBURSED QUANTITY</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700 text-slate-900 dark:text-[#F8FAFC] font-semibold">
                    <tr>
                      <td className="py-2.5 px-3 text-slate-950 dark:text-[#F8FAFC] font-bold">Fine Grain Rice</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-[#CBD5E1] font-medium">5.00 kg</td>
                      <td className="py-2.5 px-3 text-right text-slate-950 dark:text-[#F8FAFC] font-black">{totalRice}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 text-slate-950 dark:text-[#F8FAFC] font-bold">Whole Wheat Flour</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-[#CBD5E1] font-medium">3.00 kg</td>
                      <td className="py-2.5 px-3 text-right text-slate-950 dark:text-[#F8FAFC] font-black">{totalWheat}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 text-slate-950 dark:text-[#F8FAFC] font-bold">Organic Finger Millet (Ragi)</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-[#CBD5E1] font-medium">4.00 kg</td>
                      <td className="py-2.5 px-3 text-right text-slate-950 dark:text-[#F8FAFC] font-black">{totalMillet}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Digital sign block */}
            <div className="receipt-footer pt-6 border-t border-dashed border-slate-400 dark:border-slate-600 flex justify-between items-end text-xs">
              <div>
                <p className="receipt-label text-slate-500 dark:text-[#94A3B8] font-bold uppercase tracking-wider text-[10px]">
                  DISBURSEMENT DATE
                </p>
                <p className="receipt-date font-bold text-slate-950 dark:text-[#F8FAFC] text-sm mt-0.5">
                  {disbursementDateTime}
                </p>
              </div>
              <div className="text-right">
                <div className="inline-block text-center min-w-[170px]">
                  <div className="receipt-sign-box text-sm font-semibold italic text-slate-800 dark:text-[#F8FAFC] border-b-2 border-slate-700 dark:border-slate-500 pb-1 mb-1 font-serif tracking-wide">
                    Digitally Certified
                  </div>
                  <p className="receipt-label text-slate-700 dark:text-[#94A3B8] font-bold uppercase tracking-wider text-[10px]">
                    AUTHORIZED STORE SIGNATURE
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons (Fixed Bottom) */}
        <div className="flex flex-wrap gap-2 justify-end pt-3 border-t border-slate-100 dark:border-slate-800 flex-shrink-0 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl transition-all cursor-pointer border border-slate-300/40 dark:border-slate-700"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
        </div>
      </div>
    </div>
  );
};
