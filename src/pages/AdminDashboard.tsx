import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useRealtimeSync, useRealtime } from "../context/RealtimeContext";
import { Grievance } from "../types";
import NotificationBell, { NotificationItem } from "../components/NotificationBell";
import ThemeToggle from "../components/ThemeToggle";
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend 
} from "recharts";
import {
  Shield,
  Users,
  Building,
  Warehouse,
  CheckSquare,
  TrendingUp,
  Database,
  MapPin,
  RefreshCw,
  Search,
  Filter,
  BarChart3,
  PieChart as PieIcon,
  LineChart as LineIcon,
  LogOut,
  Sliders,
  Award,
  Trash2,
  Plus,
  Calendar,
  X,
  Edit,
  Loader2,
  FileText,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Printer,
  Download,
  UserCheck,
  BadgeCheck,
  CreditCard,
  FileSpreadsheet,
  Check,
  MessageSquare,
  HelpCircle,
  Send,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ExternalLink,
  Image as ImageIcon,
  FileCheck,
  FileX,
  Info,
  FileQuestion
} from "lucide-react";

const MONTH_ORDER_MAP: Record<string, number> = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

function getMonthVal(mStr: string): number {
  if (!mStr) return 0;
  return MONTH_ORDER_MAP[mStr.toLowerCase().trim()] || 0;
}

function sortDistributionsRecentFirst<T extends { year?: number | string; month?: string; distributedDate?: string; receiptNumber?: string; id?: string; [key: string]: any }>(arr: T[]): T[] {
  return [...arr].sort((a, b) => {
    const yDiff = (Number(b.year) || 0) - (Number(a.year) || 0);
    if (yDiff !== 0) return yDiff;
    const mDiff = getMonthVal(b.month || "") - getMonthVal(a.month || "");
    if (mDiff !== 0) return mDiff;
    if (a.distributedDate && b.distributedDate && a.distributedDate !== "-" && b.distributedDate !== "-") {
      const timeA = new Date(a.distributedDate).getTime();
      const timeB = new Date(b.distributedDate).getTime();
      if (!isNaN(timeA) && !isNaN(timeB) && timeA !== timeB) {
        return timeB - timeA;
      }
    }
    return (b.receiptNumber || b.id || "").localeCompare(a.receiptNumber || a.id || "");
  });
}

export default function AdminDashboard() {
  const { user, logout, apiFetch } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const validTabs = ["overview", "customers", "applications", "officers", "distributions", "graphs", "drives", "grievances"] as const;
  const initialTab = validTabs.includes(urlTab as any) ? (urlTab as typeof validTabs[number]) : "overview";

  const [activeTab, setActiveTabState] = useState<typeof validTabs[number]>(initialTab);

  const setActiveTab = (tab: typeof validTabs[number]) => {
    if (tab !== activeTab) {
      setActiveTabState(tab);
      setSearchParams({ tab }, { replace: true, preventScrollReset: true });
    }
  };

  useEffect(() => {
    if (urlTab && validTabs.includes(urlTab as any) && urlTab !== activeTab) {
      setActiveTabState(urlTab as any);
    }
  }, [urlTab, activeTab]);

  // Data States
  const [stats, setStats] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [officers, setOfficers] = useState<any[]>([]);
  const [distributions, setDistributions] = useState<any[]>([]);
  const [officerStocks, setOfficerStocks] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [bplApplications, setBplApplications] = useState<any[]>([]);
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Admin Grievance Filter States
  const [adminGrvFilter, setAdminGrvFilter] = useState<"All" | "Pending" | "In Progress" | "Resolved" | "Rejected">("All");
  const [adminGrvSearch, setAdminGrvSearch] = useState("");

  // BPL Applications Management States
  const [appSearch, setAppSearch] = useState("");
  const [appStatusFilter, setAppStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [appDistrictFilter, setAppDistrictFilter] = useState("all");
  const [selectedApp, setSelectedApp] = useState<any | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [appToDelete, setAppToDelete] = useState<any | null>(null);
  const [deletingApp, setDeletingApp] = useState(false);
  const [viewingDocument, setViewingDocument] = useState<{ doc: any; app: any } | null>(null);
  const [docZoom, setDocZoom] = useState<number>(1);
  const [docRotate, setDocRotate] = useState<number>(0);

  // Officer Delete Modal States
  const [officerToDelete, setOfficerToDelete] = useState<{ id: string; name: string; locality?: string; email?: string } | null>(null);
  const [deletingOfficer, setDeletingOfficer] = useState(false);

  // Seed Reset Modal States
  const [showSeedModal, setShowSeedModal] = useState(false);

  // Notification States with persistent localStorage support per user
  const userKey = user?.id || user?.email || user?.username || "admin";

  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`read_notifications_${userKey}`);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [clearedNotifications, setClearedNotifications] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(`cleared_notifications_${userKey}`);
      return saved ? JSON.parse(saved) : false;
    } catch (e) {
      return false;
    }
  });

  // Sync state if user changes
  useEffect(() => {
    try {
      const savedRead = localStorage.getItem(`read_notifications_${userKey}`);
      setReadNotificationIds(savedRead ? JSON.parse(savedRead) : []);

      const savedCleared = localStorage.getItem(`cleared_notifications_${userKey}`);
      setClearedNotifications(savedCleared ? JSON.parse(savedCleared) : false);
    } catch (e) {}
  }, [userKey]);

  // Compute Admin Notifications
  const notifications: NotificationItem[] = useMemo(() => {
    if (clearedNotifications) return [];
    const list: NotificationItem[] = [];

    // Pending BPL Card Applications
    const pendingApps = bplApplications.filter((a) => a.status === "pending");
    if (pendingApps.length > 0) {
      list.push({
        id: "admin-pending-bpl-apps",
        title: `${pendingApps.length} New BPL Card Applications Pending 📋`,
        message: `${pendingApps.length} citizen application(s) awaiting administrative review and approval.`,
        timestamp: "Action Required",
        createdAt: Date.now(),
        type: "warning",
        read: readNotificationIds.includes("admin-pending-bpl-apps"),
        targetTab: "applications",
        actionLabel: "Manage Applications",
      });
    }

    // Pending System Grievances
    const pendingGrvs = grievances.filter((g) => g.status === "Pending");
    if (pendingGrvs.length > 0) {
      list.push({
        id: "admin-pending-grievances",
        title: `${pendingGrvs.length} Pending System Grievance Tickets 📩`,
        message: `${pendingGrvs.length} public grievance tickets awaiting officer or admin action.`,
        timestamp: "Action Required",
        createdAt: Date.now() + 100,
        type: "alert",
        read: readNotificationIds.includes("admin-pending-grievances"),
        targetTab: "grievances",
        actionLabel: "View Grievances",
      });
    }

    // Low stock across godowns
    const lowStockOfficers = officerStocks.filter((s) => s.stock && (s.stock.rice < 2000 || s.stock.wheat < 1500));
    if (lowStockOfficers.length > 0) {
      list.push({
        id: "admin-low-stock-alert",
        title: `Low Stock in ${lowStockOfficers.length} Outlets ⚠️`,
        message: `${lowStockOfficers.map((o) => o.locality).join(", ")} report low inventory levels.`,
        timestamp: "Action Needed",
        createdAt: Date.now() - 1000,
        type: "warning",
        read: readNotificationIds.includes("admin-low-stock-alert"),
        targetTab: "officers",
        actionLabel: "Inspect Outlets",
      });
    }

    // Distribution audit logs
    if (distributions.length > 0) {
      list.push({
        id: "admin-audit-log",
        title: `${distributions.length} Ration Receipts Audited 📑`,
        message: "Latest biometric distribution records are compiled and ready for ministry inspection.",
        timestamp: "Today",
        createdAt: Date.now() - 2000,
        type: "success",
        read: readNotificationIds.includes("admin-audit-log"),
        targetTab: "distributions",
        actionLabel: "Audit Logs",
      });
    }

    // Scheduled drives
    if (schedules.length > 0) {
      list.push({
        id: "admin-drives-active",
        title: `${schedules.length} Active Ration Drives 📅`,
        message: "Public distribution drives scheduled across municipal sectors.",
        timestamp: "Active",
        createdAt: Date.now() - 3000,
        type: "info",
        read: readNotificationIds.includes("admin-drives-active"),
        targetTab: "drives",
        actionLabel: "Manage Drives",
      });
    }

    // System overview
    list.push({
      id: "admin-sys-status",
      title: "Ministry Central Ledger Active 🏛️",
      message: `System managing ${customers.length} BPL cardholders and ${officers.length} district godowns.`,
      timestamp: "Real-time",
      createdAt: Date.now() - 100000,
      type: "info",
      read: readNotificationIds.includes("admin-sys-status"),
      targetTab: "overview",
      actionLabel: "View Overview",
    });

    return list;
  }, [customers, officers, officerStocks, distributions, schedules, grievances, readNotificationIds, clearedNotifications]);

  const handleMarkAsRead = (id: string) => {
    setReadNotificationIds((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      try {
        localStorage.setItem(`read_notifications_${userKey}`, JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const handleMarkAllRead = () => {
    setReadNotificationIds((prev) => {
      const allIds = Array.from(new Set([...prev, ...notifications.map((n) => n.id)]));
      try {
        localStorage.setItem(`read_notifications_${userKey}`, JSON.stringify(allIds));
      } catch (e) {}
      return allIds;
    });
  };

  const handleClearAll = () => {
    setClearedNotifications(true);
    try {
      localStorage.setItem(`cleared_notifications_${userKey}`, JSON.stringify(true));
    } catch (e) {}
  };

  // Filter States
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerLocalityFilter, setCustomerLocalityFilter] = useState("all");
  
  const [officerSearch, setOfficerSearch] = useState("");
  
  const [distOfficerFilter, setDistOfficerFilter] = useState("all");
  const [distMonthFilter, setDistMonthFilter] = useState("all");
  const [distYearFilter, setDistYearFilter] = useState("all");

  const [seedLoading, setSeedLoading] = useState(false);

  // Add Officer Modal / Form States
  const [showAddOfficer, setShowAddOfficer] = useState(false);
  const [newOfficerName, setNewOfficerName] = useState("");
  const [newOfficerEmail, setNewOfficerEmail] = useState("");
  const [newOfficerPassword, setNewOfficerPassword] = useState("");
  const [showNewOfficerPassword, setShowNewOfficerPassword] = useState(false);
  const [newOfficerPhone, setNewOfficerPhone] = useState("");
  const [newOfficerLocality, setNewOfficerLocality] = useState("");
  const [newOfficerDistrict, setNewOfficerDistrict] = useState("Bengaluru Urban");
  const [newOfficerRice, setNewOfficerRice] = useState("1000");
  const [newOfficerWheat, setNewOfficerWheat] = useState("800");
  const [newOfficerFingerMillet, setNewOfficerFingerMillet] = useState("500");
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [submittingOfficer, setSubmittingOfficer] = useState(false);

  // Edit Customer Modal States
  const [editingCustomer, setEditingCustomer] = useState<any | null>(null);
  const [editCustName, setEditCustName] = useState("");
  const [editCustPhone, setEditCustPhone] = useState("");
  const [editCustAddress, setEditCustAddress] = useState("");
  const [editCustCardNumber, setEditCustCardNumber] = useState("");
  const [editCustActive, setEditCustActive] = useState(true);
  const [editCustRice, setEditCustRice] = useState(5);
  const [editCustWheat, setEditCustWheat] = useState(3);
  const [editCustFingerMillet, setEditCustFingerMillet] = useState(4);
  const [editCustFamily, setEditCustFamily] = useState<any[]>([]);
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Edit Officer Modal States
  const [editingOfficer, setEditingOfficer] = useState<any | null>(null);
  const [editOffName, setEditOffName] = useState("");
  const [editOffEmail, setEditOffEmail] = useState("");
  const [editOffPhone, setEditOffPhone] = useState("");
  const [editOffLocality, setEditOffLocality] = useState("");
  const [editOffDistrict, setEditOffDistrict] = useState("");
  const [editOffRice, setEditOffRice] = useState(1000);
  const [editOffWheat, setEditOffWheat] = useState(800);
  const [editOffFingerMillet, setEditOffFingerMillet] = useState(500);
  const [editOffActive, setEditOffActive] = useState(true);
  const [savingOfficer, setSavingOfficer] = useState(false);

  const { broadcastLocalChange } = useRealtime();
  const [customerToDelete, setCustomerToDelete] = useState<any | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState(false);

  const handleDeleteCustomerConfirm = async () => {
    if (!customerToDelete) return;
    setDeletingCustomer(true);
    try {
      await apiFetch(`/api/admin/customers/${customerToDelete.id}`, {
        method: "DELETE",
      });
      broadcastLocalChange({
        type: "DATA_CHANGED",
        entity: "customers",
        action: "DELETE",
        id: customerToDelete.id,
      });
      setCustomerToDelete(null);
      await loadAdminData();
    } catch (err: any) {
      alert("Failed to delete customer: " + (err.message || "Unknown error"));
    } finally {
      setDeletingCustomer(false);
    }
  };

  const handleEditCustomerClick = (customer: any) => {
    setEditingCustomer(customer);
    setEditCustName(customer.name);
    setEditCustPhone(customer.phone);
    setEditCustAddress(customer.address);
    setEditCustCardNumber(customer.bplCardNumber);
    setEditCustActive(customer.isActive);
    setEditCustRice(customer.rationAllotment?.rice || 5);
    setEditCustWheat(customer.rationAllotment?.wheat || 3);
    setEditCustFingerMillet(customer.rationAllotment?.fingerMillet || 4);
    setEditCustFamily(customer.familyMembers || []);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;
    setSavingCustomer(true);
    setFormError("");
    setFormSuccess("");
    try {
      await apiFetch(`/api/shared/customer/${editingCustomer.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: editCustName,
          phone: editCustPhone,
          address: editCustAddress,
          bplCardNumber: editCustCardNumber,
          isActive: editCustActive,
          rationAllotment: {
            rice: editCustRice,
            wheat: editCustWheat,
            fingerMillet: editCustFingerMillet,
          },
          familyMembers: editCustFamily,
        }),
      });
      broadcastLocalChange({
        type: "DATA_CHANGED",
        entity: "customers",
        action: "UPDATE",
        id: editingCustomer.id,
      });
      setFormSuccess("Customer details updated successfully!");
      setEditingCustomer(null);
      await loadAdminData();
    } catch (err: any) {
      setFormError(err.message || "Failed to update customer details");
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleEditOfficerClick = (officer: any) => {
    setEditingOfficer(officer);
    setEditOffName(officer.name);
    setEditOffEmail(officer.email);
    setEditOffPhone(officer.phone || "");
    setEditOffLocality(officer.locality);
    setEditOffDistrict(officer.district);
    setEditOffRice(officer.godownStock?.rice || 0);
    setEditOffWheat(officer.godownStock?.wheat || 0);
    setEditOffFingerMillet(officer.godownStock?.fingerMillet || 0);
    setEditOffActive(officer.isActive !== undefined ? officer.isActive : true);
  };

  const handleSaveOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOfficer) return;
    setSavingOfficer(true);
    setFormError("");
    setFormSuccess("");
    try {
      await apiFetch(`/api/admin/officers/${editingOfficer.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: editOffName,
          email: editOffEmail,
          phone: editOffPhone,
          locality: editOffLocality,
          district: editOffDistrict,
          godownStock: {
            rice: editOffRice,
            wheat: editOffWheat,
            fingerMillet: editOffFingerMillet,
          },
          isActive: editOffActive,
        }),
      });
      broadcastLocalChange({
        type: "DATA_CHANGED",
        entity: "officers",
        action: "UPDATE",
        id: editingOfficer.id,
      });
      setFormSuccess("Officer details updated successfully!");
      setEditingOfficer(null);
      await loadAdminData();
    } catch (err: any) {
      setFormError(err.message || "Failed to update officer details");
    } finally {
      setSavingOfficer(false);
    }
  };

  const loadAdminData = async (isInitial = false) => {
    try {
      if (isInitial) {
        setInitialLoading(true);
      } else {
        setIsRefreshing(true);
      }
      const [statsData, customersData, officersData, distributionsData, stocksData, schedulesData, bplAppsData, grvsData] = await Promise.all([
        apiFetch("/api/admin/stats"),
        apiFetch("/api/admin/customers"),
        apiFetch("/api/admin/officers"),
        apiFetch("/api/admin/distributions"),
        apiFetch("/api/admin/officer-stock"),
        apiFetch("/api/admin/schedules"),
        apiFetch("/api/admin/bpl-applications"),
        apiFetch("/api/admin/grievances").catch(() => []),
      ]);
      setStats(statsData);
      
      // Deduplicate customers by bplCardNumber before storing in state
      const uniqueCustomers = Array.from(
        new Map(
          (customersData || []).map((customer: any) => [
            (customer.bplCardNumber || customer.id || "").trim().toLowerCase(),
            customer,
          ])
        ).values()
      );
      setCustomers(uniqueCustomers);
      setOfficers(officersData);
      setDistributions(distributionsData);
      setOfficerStocks(stocksData);
      setSchedules(schedulesData || []);
      setBplApplications(bplAppsData || []);
      setGrievances(grvsData || []);
    } catch (e) {
      console.error("Failed to load admin dashboard statistics", e);
    } finally {
      if (isInitial) {
        setInitialLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  };

  const handleDownloadDoc = (doc: any, app: any) => {
    if (doc.fileData && doc.fileData.startsWith("data:")) {
      const link = document.createElement("a");
      link.href = doc.fileData;
      const citizenName = (app.fullName || app.name || "citizen").replace(/\s+/g, "_");
      link.download = doc.fileName || `${(doc.key || "document")}_${citizenName}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    handlePrintDoc(doc, app);
  };

  const handlePrintDoc = (doc: any, app: any) => {
    try {
      const isImage = Boolean(
        (doc.fileType && doc.fileType.startsWith("image/")) ||
        (doc.fileData && doc.fileData.startsWith("data:image/")) ||
        /\.(jpe?g|png|webp|gif|bmp|svg)$/i.test(doc.fileName || "")
      );

      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      const docWindow = iframe.contentWindow?.document;
      if (docWindow) {
        docWindow.open();
        docWindow.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>${doc.name || "Customer Document"} - ${app.fullName || app.name || "Citizen"}</title>
              <style>
                body { font-family: system-ui, -apple-system, sans-serif; padding: 30px; color: #0f172a; line-height: 1.5; }
                .header { border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 20px; text-align: center; }
                .header h1 { font-size: 18px; color: #1e3a8a; margin: 0 0 4px 0; text-transform: uppercase; font-weight: 800; }
                .header p { font-size: 11px; color: #64748b; margin: 0; text-transform: uppercase; }
                .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 20px; margin-bottom: 20px; background: #f8fafc; }
                .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; font-size: 12px; }
                .label { font-size: 10px; color: #64748b; font-weight: bold; text-transform: uppercase; }
                .value { font-weight: 700; color: #0f172a; }
                .img-container { text-align: center; margin: 20px 0; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; background: #ffffff; }
                .img-container img { max-width: 100%; max-height: 500px; object-contain; border-radius: 4px; }
                @media print { body { padding: 0; } }
              </style>
            </head>
            <body>
              <div class="header">
                <h1>Government of India • Ministry of Food Grain</h1>
                <p>Official Verification Document • ${doc.name || "Attachment Record"}</p>
              </div>
              <div class="box">
                <div class="grid">
                  <div><div class="label">Applicant Name</div><div class="value">${app.fullName || app.name || "Citizen"}</div></div>
                  <div><div class="label">Aadhaar Number</div><div class="value" style="font-family: monospace;">${app.aadhaarNumber || "N/A"}</div></div>
                  <div><div class="label">Application Reference</div><div class="value" style="font-family: monospace;">${app.applicationNumber || app.bplCardNumber || app.id}</div></div>
                  <div><div class="label">District & PIN</div><div class="value">${app.district || app.areaOfficerLocality || "State Zone"} - ${app.pinCode || "560001"}</div></div>
                  <div><div class="label">Verified Household Income</div><div class="value">₹${Number(app.annualIncome || app.income || 75000).toLocaleString("en-IN")} / yr</div></div>
                  <div><div class="label">Verification Status</div><div class="value" style="color: #15803d;">DIGITALLY VERIFIED & AUDITED</div></div>
                </div>
              </div>
              ${
                isImage && doc.fileData
                  ? `<div class="img-container">
                      <p style="font-size: 11px; font-weight: bold; color: #1e3a8a; margin-bottom: 8px; text-transform: uppercase;">Citizen Uploaded Image Proof: ${doc.fileName || ""}</p>
                      <img src="${doc.fileData}" alt="${doc.name || "Citizen Upload"}" />
                    </div>`
                  : ""
              }
              <div style="font-size: 11px; color: #64748b; text-align: center; margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                This document was officially submitted and verified under the Public Distribution Services (PDS) portal.
              </div>
            </body>
          </html>
        `);
        docWindow.close();

        setTimeout(() => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch (e) {
            window.print();
          }
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 1000);
        }, 300);
        return;
      }
    } catch (e) {
      console.warn("Print doc failed", e);
    }
    window.print();
  };

  const renderDocumentPreviewContent = (doc: any, app: any) => {
    const docKey = (doc.key || doc.name || doc.title || "").toLowerCase();
    const hasFileData = Boolean(doc.fileData && String(doc.fileData).startsWith("data:"));
    const isDocUploaded = Boolean(
      doc.uploaded === true ||
      (doc.uploaded !== false && Boolean(doc.fileData)) ||
      (doc.uploaded !== false && doc.fileName && doc.fileName !== "Not Uploaded" && !doc.key?.toLowerCase().includes("caste"))
    );

    // =========================================================================
    // CASE 0: DOCUMENT NOT UPLOADED (e.g. Optional caste cert or unsubmitted docs)
    // =========================================================================
    if (!isDocUploaded || doc.uploaded === false || doc.fileName === "Not Uploaded") {
      const isMandatory = Boolean(doc.required);
      return (
        <div className="space-y-6">
          <div className="bg-amber-50/60 border-2 border-dashed border-amber-300 p-6 sm:p-8 rounded-2xl text-center relative">
            <div className="w-16 h-16 bg-amber-100 border border-amber-300 text-amber-800 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xs">
              <FileX className="w-8 h-8 text-amber-700" />
            </div>
            <span className="px-3 py-1 bg-amber-200/90 text-amber-950 font-bold text-xs rounded-full inline-block mb-2">
              {isMandatory ? "Mandatory Document Missing" : "Optional Document — Not Uploaded by Citizen"}
            </span>
            <h3 className="text-lg font-bold text-slate-900 font-display">
              {doc.name || doc.title || "Caste / Community Certificate (SC / ST / OBC)"}
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto mt-2 leading-relaxed">
              The applicant did not attach this document during online BPL application submission.
            </p>

            <div className="mt-6 p-4 bg-white rounded-xl border border-amber-200 max-w-lg mx-auto text-left text-xs space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500 font-semibold">Document Name:</span>
                <span className="font-bold text-slate-900">{doc.name || "Caste / Community Certificate"}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500 font-semibold">Requirement Status:</span>
                <span className="font-bold text-slate-700">{isMandatory ? "Mandatory Proof *" : "Optional (Reservation Benefits)"}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500 font-semibold">Submission State:</span>
                <span className="font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded text-[11px]">
                  Not Uploaded
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Verification Impact:</span>
                <span className="font-bold text-emerald-900 dark:text-[#86EFAC]">Eligible for Standard BPL Allocation</span>
              </div>
            </div>

            <div className="mt-5 p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-950 max-w-lg mx-auto flex items-center gap-2 text-left">
              <Info className="w-5 h-5 text-blue-700 shrink-0" />
              <p className="text-[11px] leading-tight">
                Optional certificates are not required for regular BPL ration card approval when household income (&lt; ₹1,20,000), address proof, and UIDAI identity are verified.
              </p>
            </div>
          </div>
        </div>
      );
    }
    const isImage = Boolean(
      (doc.fileType && doc.fileType.startsWith("image/")) ||
      (doc.fileData && String(doc.fileData).startsWith("data:image/")) ||
      /\.(jpe?g|png|webp|gif|bmp|svg)$/i.test(doc.fileName || "")
    );
    const isPdf = Boolean(
      (doc.fileType && doc.fileType.includes("pdf")) ||
      (doc.fileData && String(doc.fileData).startsWith("data:application/pdf")) ||
      /\.pdf$/i.test(doc.fileName || "")
    );

    // =========================================================================
    // CASE 1: REAL UPLOADED CITIZEN IMAGE (Display exact photo uploaded by citizen)
    // =========================================================================
    if (hasFileData && isImage) {
      return (
        <div className="space-y-5">
          {/* Image Inspection Workbench Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900 text-white rounded-xl shadow-xs">
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 bg-[#14532D] text-[#DCFCE7] font-bold rounded-md border border-[#166534] text-[10px] flex items-center gap-1 shadow-2xs badge-green-contrast">
                <CheckCircle2 className="w-3 h-3 text-[#86EFAC] shrink-0" />
                Citizen Uploaded Photo / Scan
              </span>
              <span className="text-slate-400 font-mono text-[11px] truncate max-w-[200px]">
                {doc.fileName || "citizen_upload.jpg"}
              </span>
              <span className="text-slate-500 text-[10px]">
                • {((doc.fileSize || 0) / 1024).toFixed(1)} KB
              </span>
            </div>

            {/* Viewer Zoom & Orientation Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDocZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono font-bold px-2 py-1 bg-slate-800 rounded-md text-slate-300 min-w-[50px] text-center">
                {Math.round(docZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setDocZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDocRotate((r) => (r + 90) % 360)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                title="Rotate 90° Clockwise"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDocZoom(1);
                  setDocRotate(0);
                }}
                className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                title="Reset Zoom & Orientation"
              >
                Reset
              </button>
              <a
                href={doc.fileData}
                target="_blank"
                rel="noreferrer"
                className="p-1.5 bg-blue-900/80 hover:bg-blue-800 text-blue-200 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                title="Open Image in Full Resolution Tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* High-Contrast Image Canvas Display */}
          <div className="relative bg-slate-950 rounded-2xl p-6 flex items-center justify-center min-h-[360px] max-h-[55vh] overflow-auto border border-slate-800 shadow-inner">
            <div
              className="transition-transform duration-200 origin-center flex items-center justify-center"
              style={{
                transform: `scale(${docZoom}) rotate(${docRotate}deg)`,
              }}
            >
              <img
                src={doc.fileData}
                alt={doc.name || "Uploaded Document Proof"}
                className="max-h-[48vh] max-w-full object-contain rounded-lg shadow-2xl border border-slate-700 select-none pointer-events-auto"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Verification & Metadata Comparison Box */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <h5 className="font-bold text-slate-900 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-blue-950">
                <FileCheck className="w-4 h-4 text-emerald-600" />
                Citizen Upload Metadata
              </h5>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">Original File Name</span>
                  <span className="font-semibold text-slate-800 truncate block font-mono">{doc.fileName || "upload.jpg"}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">Document Format</span>
                  <span className="font-semibold text-slate-800 uppercase">{doc.fileType || "image/jpeg"}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">Payload File Size</span>
                  <span className="font-semibold text-slate-800 font-mono">{((doc.fileSize || 0) / 1024).toFixed(1)} KB</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">Submission Time</span>
                  <span className="font-semibold text-slate-800">{new Date(doc.uploadedAt || app.appliedAt || Date.now()).toLocaleDateString("en-IN")}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-xl space-y-2 text-xs">
              <h5 className="font-bold text-blue-950 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                <BadgeCheck className="w-4 h-4 text-blue-700" />
                Cross-Verification With Profile
              </h5>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500 font-bold block text-[10px]">Applicant Name</span>
                  <span className="font-bold text-slate-900">{app.fullName || app.name || "Citizen"}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold block text-[10px]">Aadhaar Number</span>
                  <span className="font-mono font-bold text-blue-900">{app.aadhaarNumber || "N/A"}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold block text-[10px]">Household Income</span>
                  <span className="font-bold text-emerald-900 dark:text-[#86EFAC] font-mono">₹{Number(app.annualIncome || app.income || 75000).toLocaleString("en-IN")} / yr</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold block text-[10px]">Jurisdiction / PIN</span>
                  <span className="font-semibold text-slate-800">{app.district || app.areaOfficerLocality || "State Zone"} - {app.pinCode || "560001"}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // =========================================================================
    // CASE 2: REAL UPLOADED PDF FILE
    // =========================================================================
    if (hasFileData && isPdf) {
      return (
        <div className="space-y-5">
          <div className="flex items-center justify-between p-3 bg-slate-900 text-white rounded-xl shadow-xs">
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 bg-[#14532D] text-[#DCFCE7] font-bold rounded-md border border-[#166534] text-[10px] flex items-center gap-1 shadow-2xs badge-green-contrast">
                <CheckCircle2 className="w-3 h-3 text-[#86EFAC] shrink-0" /> Citizen Uploaded PDF
              </span>
              <span className="text-slate-400 font-mono text-[11px] truncate max-w-[200px]">
                {doc.fileName || "document.pdf"}
              </span>
              <span className="text-slate-500 text-[10px]">
                • {((doc.fileSize || 0) / 1024).toFixed(1)} KB
              </span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={doc.fileData}
                download={doc.fileName || "citizen_document.pdf"}
                className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>Save PDF</span>
              </a>
              <a
                href={doc.fileData}
                target="_blank"
                rel="noreferrer"
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                title="Open in Tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="w-full h-[500px] rounded-xl overflow-hidden border border-slate-300 shadow-xs bg-slate-100">
            <iframe
              src={doc.fileData}
              title={doc.name || "PDF Document Viewer"}
              className="w-full h-full border-0"
            />
          </div>

          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-950 flex items-center gap-2">
            <BadgeCheck className="w-5 h-5 text-blue-700 shrink-0" />
            <p>PDF document submitted by <strong>{app.fullName || app.name || "Citizen"}</strong>. Review contents above to verify validity against BPL ration requirements.</p>
          </div>
        </div>
      );
    }

    // =========================================================================
    // CASE 3: FALLBACK OFFICIAL RECORD FORMAT (Seed applications or simulated records)
    // =========================================================================
    if (docKey.includes("identity") || docKey.includes("aadhaar") || docKey.includes("voter")) {
      return (
        <div className="space-y-6">
          <div className="bg-amber-50/80 border border-amber-200 p-5 rounded-2xl relative">
            <div className="flex justify-between items-start border-b border-amber-200 pb-3 mb-4">
              <div>
                <p className="text-[10px] font-extrabold text-amber-900 uppercase tracking-widest">Government of India • Unique Identification Authority</p>
                <h3 className="text-lg font-black text-slate-900 tracking-tight">AADHAAR / IDENTITY PROOF RECORD</h3>
              </div>
              <span className="px-2.5 py-0.5 bg-amber-200 text-amber-950 font-mono font-bold text-[10px] rounded">OFFICIAL COPY</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="col-span-1 flex flex-col items-center justify-center p-3 bg-white/80 rounded-xl border border-amber-200/60 text-center">
                <div className="w-20 h-24 bg-slate-200 border-2 border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-400 font-bold mb-2">
                  <Users className="w-8 h-8 mb-1 text-slate-400" />
                  <span className="text-[9px]">PASSPORT PHOTO</span>
                </div>
                <p className="font-bold text-slate-900 text-[11px] truncate w-full">{app.fullName || app.name || "Citizen"}</p>
                <p className="text-[10px] text-slate-500 font-mono">DOB: {app.dob || "15/08/1988"}</p>
              </div>

              <div className="col-span-2 space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-amber-800 font-bold uppercase block">Applicant Full Name</span>
                    <span className="font-bold text-slate-900 text-sm">{app.fullName || app.name || "Citizen"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-amber-800 font-bold uppercase block">Aadhaar Number</span>
                    <span className="font-mono font-extrabold text-blue-900 text-sm">{app.aadhaarNumber || "1234 5678 9012"}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-amber-800 font-bold uppercase block">Gender / Mobile</span>
                    <span className="font-semibold text-slate-800">{app.gender || "Male"} • {app.phone || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-amber-800 font-bold uppercase block">Verification Status</span>
                    <span className="font-bold text-emerald-900 dark:text-[#86EFAC] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-[#86EFAC]" /> Biometric Match Verified
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-amber-800 font-bold uppercase block">Registered Address</span>
                  <span className="font-medium text-slate-800 text-[11px]">
                    {app.houseNo ? `${app.houseNo}, ` : ""}{app.street || ""}, {app.village || "Ward 4"}, {app.district || app.areaOfficerLocality || "State Zone"} - {app.pinCode || "560001"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-950 flex items-center gap-2">
            <BadgeCheck className="w-5 h-5 text-blue-700 shrink-0" />
            <p>This identity document has been verified against national biometric records. Full UIDAI linkage matches applicant name and Aadhaar number.</p>
          </div>
        </div>
      );
    }

    if (docKey.includes("income")) {
      return (
        <div className="space-y-6">
          <div className="bg-emerald-50/70 border border-emerald-200 p-6 rounded-2xl relative">
            <div className="text-center border-b border-emerald-200 pb-4 mb-4">
              <p className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-widest">Revenue Department • Government Office of the Tahsildar</p>
              <h3 className="text-xl font-black text-emerald-950 uppercase mt-1">OFFICIAL CERTIFICATE OF FAMILY INCOME</h3>
              <p className="text-xs text-emerald-700 font-mono mt-0.5">Cert. Ref No: INC/2026/KA/{((app.district || app.areaOfficerLocality || "MYS")).substring(0,3).toUpperCase()}/98214</p>
            </div>

            <div className="space-y-3 text-xs text-slate-800 leading-relaxed">
              <p>
                This is to certify that <strong>{app.fullName || app.name || "Citizen"}</strong>, resident of <strong>{app.houseNo ? `${app.houseNo}, ` : ""}{app.street || ""}, {app.district || app.areaOfficerLocality || "District"} - {app.pinCode || "560001"}</strong>, has submitted proof of income verified by the Revenue Inspector.
              </p>

              <div className="p-4 bg-white rounded-xl border border-emerald-200 my-4 text-center">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Verified Total Annual Household Income</span>
                <span className="text-2xl font-black text-[#14532D] dark:text-[#86EFAC] font-mono">
                  ₹{Number(app.annualIncome || app.income || 75000).toLocaleString("en-IN")} / annum
                </span>
                <span className="mt-1 inline-block px-2.5 py-0.5 bg-[#14532D] text-[#DCFCE7] border border-[#166534] font-bold text-[10px] rounded-full badge-bpl-qualified shadow-2xs">
                  QUALIFIED FOR BPL RATION SCHEME (&lt; ₹1,20,000 Threshold)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-emerald-200/60 text-[11px]">
                <div>
                  <span className="text-slate-500 font-bold block">Primary Occupation</span>
                  <span className="font-semibold text-slate-900">{app.occupation || "Agricultural Laborer / Daily Wage Worker"}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold block">Social Category</span>
                  <span className="font-semibold text-slate-900">{app.casteCategory || "General / Backward Category"}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-center justify-between">
            <span className="font-semibold text-slate-700">Issued By: Tahsildar & Sub-Divisional Magistrate, {app.district || app.areaOfficerLocality || "State Zone"} District</span>
            <span className="font-mono text-[10px] bg-slate-200 px-2 py-0.5 rounded font-bold">DIGITAL SEAMLESS SIGNATURE</span>
          </div>
        </div>
      );
    }

    if (docKey.includes("address") || docKey.includes("residence") || docKey.includes("proof")) {
      return (
        <div className="space-y-6">
          <div className="bg-blue-50/60 border border-blue-200 p-6 rounded-2xl">
            <div className="flex justify-between items-center border-b border-blue-200 pb-3 mb-4">
              <div>
                <p className="text-[10px] font-extrabold text-blue-900 uppercase tracking-widest">State Utility & Domicile Board</p>
                <h3 className="text-lg font-black text-slate-900">CERTIFICATE OF DOMICILE & RESIDENTIAL PROOF</h3>
              </div>
              <span className="badge-reference-id text-[10px]">UTILITY / DOMICILE RECORD</span>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 p-3 bg-white rounded-xl border border-blue-100">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Premises Resident</span>
                  <span className="font-bold text-slate-900 text-sm">{app.fullName || app.name || "Citizen"}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Utility / Electricity Consumer No</span>
                  <span className="font-mono font-bold text-blue-900 text-sm">ELE-KA-{(app.pinCode || "570001")}-8812</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Official Address Breakdown</span>
                <div className="p-3 bg-white rounded-xl border border-blue-100 space-y-1">
                  <p><strong>House / Plot No:</strong> {app.houseNo || "No. 42 / B"}</p>
                  <p><strong>Street / Locality:</strong> {app.street || "Main Gram Panchayat Road"}</p>
                  <p><strong>Village / Ward:</strong> {app.village || "Central Ward"}, {app.district || app.areaOfficerLocality || "State Zone"}</p>
                  <p><strong>Postal PIN Code:</strong> <span className="font-mono font-bold">{app.pinCode || "560001"}</span></p>
                </div>
              </div>

              <div className="p-3 bg-emerald-50/90 dark:bg-[#14532D]/30 border border-emerald-300 dark:border-[#166534] rounded-xl text-emerald-950 dark:text-[#DCFCE7] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-800 dark:text-[#86EFAC] shrink-0" />
                <span className="font-medium">Verified with Gram Panchayat & Revenue Land Records. Address matches primary application details.</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (docKey.includes("declaration") || docKey.includes("self") || docKey.includes("affidavit")) {
      return (
        <div className="space-y-6">
          <div className="bg-slate-50 border-2 border-slate-300 p-6 rounded-2xl relative">
            <div className="text-center border-b-2 border-slate-900 pb-4 mb-4">
              <p className="text-[10px] font-extrabold text-slate-600 uppercase tracking-widest">NON-JUDICIAL STAMP PAPER AFFIDAVIT</p>
              <h3 className="text-xl font-black text-slate-900 uppercase tracking-wide">SWORN SELF-DECLARATION FOR BPL BENEFIT</h3>
              <p className="text-xs text-slate-500 font-mono mt-0.5">Form 1-B • Public Distribution Act, 1955</p>
            </div>

            <div className="space-y-3 text-xs text-slate-800 leading-relaxed font-serif p-4 bg-white rounded-xl border border-slate-200">
              <p>
                I, <strong>{app.fullName || app.name || "Citizen"}</strong>, Son/Daughter/Wife of head of family, residing at <strong>{app.houseNo ? `${app.houseNo}, ` : ""}{app.street || ""}, {app.district || app.areaOfficerLocality || "District"} - {app.pinCode || "560001"}</strong>, do hereby solemnly affirm and state on oath as follows:
              </p>
              <ol className="list-decimal list-inside space-y-1.5 pl-2 font-sans text-[11px] text-slate-700">
                <li>That my total annual household family income from all sources is ₹{Number(app.annualIncome || app.income || 75000).toLocaleString("en-IN")}, which is well below the prescribed BPL eligibility limit (&lt; ₹1,20,000).</li>
                <li>That no member of my household is an income tax payee or holds permanent government employment.</li>
                <li>That all details provided for {(app.familyMembers || []).length || 1} family member(s) are true and correct to the best of my knowledge.</li>
              </ol>
              <p className="pt-2 text-[11px] font-sans font-medium text-slate-600">
                I authorize the PDS Ministry and Area Officer to verify my details with national databases.
              </p>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-300 flex justify-between items-center text-xs font-sans">
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase">Date of Declaration</p>
                <p className="font-bold text-slate-800 font-mono">{new Date(app.appliedAt || Date.now()).toLocaleDateString("en-IN")}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Applicant Signature</p>
                <p className="font-extrabold text-blue-900 font-mono text-sm underline">{app.fullName} (E-Signed)</p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="bg-slate-50 border border-slate-200 p-6 rounded-2xl text-center">
          <div className="w-16 h-16 bg-blue-100 text-blue-900 rounded-2xl flex items-center justify-center mx-auto mb-3 font-bold">
            <FileText className="w-8 h-8 text-blue-800" />
          </div>
          <h3 className="font-bold text-slate-900 text-sm">{doc.name || doc.title || "Uploaded Document Attachment"}</h3>
          <p className="text-xs text-slate-500 font-mono mt-1">{doc.fileName || "Customer_Upload.pdf"}</p>

          <div className="mt-6 p-4 bg-white rounded-xl border border-slate-200 max-w-md mx-auto text-left text-xs space-y-2">
            <p><strong>Applicant Name:</strong> {app.fullName}</p>
            <p><strong>Aadhaar Number:</strong> <span className="font-mono">{app.aadhaarNumber}</span></p>
            <p><strong>District / Taluk:</strong> {app.district} ({app.taluk || "Central Ward"})</p>
            <p><strong>Status:</strong> <span className="text-[#14532D] dark:text-[#86EFAC] font-extrabold inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-[#14532D] dark:text-[#86EFAC]" /> Verified PDF Attachment</span></p>
          </div>
        </div>
      </div>
    );
  };

  const handlePrintSummary = (app: any) => {
    if (!app) return;
    try {
      const refNo = app.applicationNumber || app.id || "BPL-APP-2026";
      const applicantName = app.fullName || app.name || "Citizen Applicant";
      const printTitle = `BPL_Application_Summary_${refNo}.pdf`;

      const familyMembersList = app.familyMembers && app.familyMembers.length > 0 ? app.familyMembers : [
        { name: applicantName, relation: "Head of Household", age: 38, gender: app.gender || "Male", aadhaar: app.aadhaarNumber }
      ];

      const familyRows = familyMembersList.map((m: any, idx: number) => `
        <tr>
          <td style="padding: 6px 8px; border-bottom: 1px solid #cbd5e1; text-align: center; font-weight: bold;">${idx + 1}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #cbd5e1; font-weight: bold; color: #0f172a;">${m.name}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #cbd5e1;">${m.relation}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #cbd5e1;">${m.age} yrs • ${m.gender || "N/A"}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #cbd5e1; font-family: monospace; font-weight: 600;">${m.aadhaar || app.aadhaarNumber || "N/A"}</td>
        </tr>
      `).join("");

      const docsList = (app.documents && app.documents.length > 0) ? app.documents : [
        { name: "Identity Proof (Aadhaar Card)", fileName: `Aadhaar_${applicantName.replace(/\s+/g, "_")}.pdf` },
        { name: "Income Certificate (< ₹1.2L)", fileName: `Income_Cert_${applicantName.replace(/\s+/g, "_")}.pdf` },
        { name: "Proof of Residence (Domicile / Utility)", fileName: `Domicile_Proof_${app.district || "District"}.pdf` },
        { name: "Signed Self Declaration Affidavit", fileName: `Affidavit_Signed_${applicantName.replace(/\s+/g, "_")}.pdf` }
      ];

      const docRows = docsList.map((doc: any) => `
        <div style="padding: 8px 12px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
          <div>
            <span style="font-weight: 700; font-size: 12px; color: #0f172a;">✓ ${doc.name || doc.title || "Mandatory Proof"}</span>
            <span style="font-size: 10px; color: #64748b; font-family: monospace; display: block;">${doc.fileName || "Verified_Document.pdf"}</span>
          </div>
          <span style="font-size: 10px; background: #14532d; color: #dcfce7; font-weight: 800; padding: 3px 8px; border-radius: 4px; border: 1px solid #166534;">VERIFIED PDF</span>
        </div>
      `).join("");

      const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>${printTitle}</title>
            <style>
              @page {
                size: A4 portrait;
                margin: 12mm;
              }
              * { box-sizing: border-box; }
              body {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                padding: 24px;
                color: #0f172a;
                line-height: 1.4;
                background-color: #f1f5f9;
              }
              .page-container {
                max-width: 800px;
                margin: 0 auto;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 12px;
                padding: 32px;
                box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1);
              }
              .action-bar {
                position: sticky;
                top: 0;
                background: #0f172a;
                color: #ffffff;
                padding: 12px 20px;
                border-radius: 10px;
                margin-bottom: 24px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
              }
              .action-bar p { margin: 0; font-size: 13px; font-weight: 600; }
              .action-btn {
                background: #2563eb;
                color: white;
                border: none;
                padding: 8px 18px;
                border-radius: 6px;
                font-weight: 700;
                font-size: 12px;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 6px;
              }
              .action-btn:hover { background: #1d4ed8; }
              .header {
                border-bottom: 3px solid #1e3a8a;
                padding-bottom: 16px;
                margin-bottom: 24px;
                text-align: center;
              }
              .header h1 {
                font-size: 20px;
                color: #1e3a8a;
                margin: 0 0 4px 0;
                text-transform: uppercase;
                font-weight: 900;
                letter-spacing: 0.5px;
              }
              .header p {
                font-size: 11px;
                color: #475569;
                margin: 0;
                text-transform: uppercase;
                font-weight: 700;
                letter-spacing: 1px;
              }
              .ref-badge {
                background: #eff6ff;
                border: 1.5px solid #bfdbfe;
                color: #1e40af;
                font-family: monospace;
                font-weight: 800;
                padding: 6px 14px;
                border-radius: 8px;
                display: inline-block;
                margin-top: 10px;
                font-size: 13px;
              }
              .section {
                margin-bottom: 20px;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 10px;
                padding: 16px;
              }
              .section-title {
                font-size: 11px;
                font-weight: 800;
                color: #1e3a8a;
                text-transform: uppercase;
                letter-spacing: 0.8px;
                margin-bottom: 12px;
                border-bottom: 2px solid #f1f5f9;
                padding-bottom: 6px;
              }
              .grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 12px;
                font-size: 12px;
              }
              .label {
                font-size: 9px;
                color: #64748b;
                font-weight: 800;
                text-transform: uppercase;
                letter-spacing: 0.5px;
              }
              .value {
                font-weight: 700;
                color: #0f172a;
                margin-top: 2px;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12px;
                margin-top: 8px;
              }
              th {
                background: #f1f5f9;
                color: #334155;
                font-size: 10px;
                font-weight: 800;
                text-transform: uppercase;
                text-align: left;
                padding: 8px 10px;
                border-bottom: 2px solid #cbd5e1;
              }
              .footer {
                margin-top: 36px;
                border-top: 2px solid #cbd5e1;
                padding-top: 18px;
                font-size: 11px;
                color: #475569;
                display: flex;
                justify-content: space-between;
                align-items: flex-end;
              }
              @media print {
                .action-bar { display: none !important; }
                body { background: white; padding: 0; }
                .page-container { border: none; box-shadow: none; padding: 0; }
              }
            </style>
          </head>
          <body>
            <div class="action-bar">
              <p>📄 BPL Application Verification & Audit Summary PDF Preview</p>
              <button class="action-btn" onclick="window.print()">
                🖨️ Save as PDF / Print Document
              </button>
            </div>

            <div class="page-container">
              <div class="header">
                <h1>Government of India • Ministry of Food Grain</h1>
                <p>Public Distribution System (PDS) Application Audit Summary</p>
                <div class="ref-badge">Application Ref: ${refNo}</div>
              </div>

              <div class="section">
                <div class="section-title">1. Primary Applicant Personal Information</div>
                <div class="grid">
                  <div><div class="label">Full Name</div><div class="value">${applicantName}</div></div>
                  <div><div class="label">Aadhaar Number</div><div class="value" style="font-family: monospace;">${app.aadhaarNumber || "N/A"}</div></div>
                  <div><div class="label">Contact Phone</div><div class="value">${app.phone || "N/A"}</div></div>
                  <div><div class="label">Annual Household Income</div><div class="value" style="color: #14532d; font-weight: 800;">₹${Number(app.annualIncome || 75000).toLocaleString("en-IN")} / yr (BPL Qualified)</div></div>
                  <div><div class="label">Gender & DOB</div><div class="value">${app.gender || "Male"} • ${app.dob || "15/08/1988"}</div></div>
                  <div><div class="label">Application Status</div><div class="value" style="text-transform: uppercase; color: #1e3a8a;">${app.status || "pending"}</div></div>
                </div>
              </div>

              <div class="section">
                <div class="section-title">2. Residential Address & Jurisdiction</div>
                <div class="grid">
                  <div style="grid-column: span 2;"><div class="label">Full House Address</div><div class="value">${app.houseNo ? app.houseNo + ", " : ""}${app.street || ""}, ${app.village || "Central Ward"}, ${app.district} - ${app.pinCode}</div></div>
                  <div><div class="label">Taluk & District</div><div class="value">${app.taluk || "Central Taluk"} / ${app.district}</div></div>
                  <div><div class="label">Assigned Licensing Officer</div><div class="value">${app.areaOfficerName || "District PDS Licensing Officer"}</div></div>
                </div>
              </div>

              <div class="section">
                <div class="section-title">3. Household Family Composition (${familyMembersList.length} Person(s))</div>
                <table>
                  <thead>
                    <tr>
                      <th style="text-align: center;">#</th>
                      <th>Member Name</th>
                      <th>Relationship</th>
                      <th>Age / Gender</th>
                      <th>Aadhaar Number</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${familyRows}
                  </tbody>
                </table>
              </div>

              <div class="section">
                <div class="section-title">4. Attached Verification Documents</div>
                ${docRows}
              </div>

              ${reviewNotes || app.reviewNotes ? `
                <div class="section">
                  <div class="section-title">5. Official Audit Remarks</div>
                  <div style="font-size: 12px; color: #0f172a; font-weight: 600;">${reviewNotes || app.reviewNotes}</div>
                </div>
              ` : ""}

              <div class="footer">
                <div>
                  <p style="margin: 0 0 4px 0;"><strong>Generated Date:</strong> ${new Date().toLocaleDateString("en-IN")} ${new Date().toLocaleTimeString("en-IN")}</p>
                  <p style="margin: 0;"><strong>Authority:</strong> Directorate of Food, Civil Supplies & Consumer Affairs</p>
                </div>
                <div style="text-align: right;">
                  <div style="font-size: 10px; font-family: monospace; color: #1e3a8a; border: 1px solid #bfdbfe; padding: 4px 8px; border-radius: 4px; display: inline-block; margin-bottom: 8px;">
                    [ DIGITALLY AUDITED & SEALED ]
                  </div>
                  <p style="margin: 0; font-weight: bold; font-size: 11px;">Authorized Signatory</p>
                </div>
              </div>
            </div>

            <script>
              window.onload = function() {
                setTimeout(function() {
                  window.print();
                }, 400);
              };
            </script>
          </body>
        </html>
      `;

      // Try window.open first
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        return;
      }

      // Fallback to hidden iframe if window.open is blocked
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      const iframeDoc = iframe.contentWindow?.document;
      if (iframeDoc) {
        iframeDoc.open();
        iframeDoc.write(htmlContent);
        iframeDoc.close();
        setTimeout(() => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch (e) {
            window.print();
          }
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 1000);
        }, 300);
        return;
      }
    } catch (e) {
      console.warn("Print summary failed", e);
    }
    window.print();
  };

  const handleUpdateAppStatus = async (appId: string, status: "approved" | "rejected") => {
    if (status === "rejected" && !rejectionReasonInput.trim()) {
      alert("Please enter a reason for rejecting this BPL card application.");
      return;
    }
    try {
      setActionLoading(true);
      const res = await apiFetch(`/api/admin/bpl-applications/${appId}/status`, {
        method: "PUT",
        body: JSON.stringify({
          status,
          rejectionReason: rejectionReasonInput.trim(),
          officerNotes: reviewNotes.trim(),
        }),
      });
      broadcastLocalChange({
        type: "DATA_CHANGED",
        entity: "bplApplications",
        action: "UPDATE",
        id: appId,
      });
      if (status === "approved") {
        broadcastLocalChange({
          type: "DATA_CHANGED",
          entity: "customers",
          action: "CREATE",
        });
      }
      alert(res.message || `Application ${status} successfully.`);
      setSelectedApp(null);
      setRejectionReasonInput("");
      setReviewNotes("");
      await loadAdminData();
    } catch (err: any) {
      alert("Failed to update application status: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteBPLApp = async (app: any) => {
    try {
      setDeletingApp(true);
      const res = await apiFetch(`/api/admin/bpl-applications/${app.id}`, {
        method: "DELETE",
      });
      broadcastLocalChange({
        type: "DATA_CHANGED",
        entity: "bplApplications",
        action: "DELETE",
        id: app.id,
      });
      alert(res.message || `Application ${app.applicationNumber} deleted successfully.`);
      setAppToDelete(null);
      if (selectedApp?.id === app.id) {
        setSelectedApp(null);
      }
      await loadAdminData();
    } catch (err: any) {
      alert("Failed to delete application: " + err.message);
    } finally {
      setDeletingApp(false);
    }
  };

  useEffect(() => {
    loadAdminData(true);
  }, []);

  useRealtimeSync(
    ["customers", "officers", "distributions", "schedules", "grievances", "bplApplications"],
    () => {
      loadAdminData(false);
    }
  );

  const handleAddOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    if (!newOfficerName || !newOfficerEmail || !newOfficerPassword || !newOfficerLocality || !newOfficerDistrict) {
      setFormError("Please fill in all mandatory fields.");
      return;
    }
    if (newOfficerPassword.length < 6) {
      setFormError("Password must be at least 6 characters.");
      return;
    }
    if (!/\d/.test(newOfficerPassword)) {
      setFormError("Password must contain at least one numerical digit (0-9).");
      return;
    }
    if (!/[^A-Za-z0-9]/.test(newOfficerPassword)) {
      setFormError("Password must contain at least one special character (!@#$%^&* etc.).");
      return;
    }
    if (newOfficerPhone && newOfficerPhone.length !== 10) {
      setFormError("Mobile number must be exactly 10 digits.");
      return;
    }
    try {
      setSubmittingOfficer(true);
      const res = await apiFetch("/api/admin/officers", {
        method: "POST",
        body: JSON.stringify({
          name: newOfficerName,
          email: newOfficerEmail,
          password: newOfficerPassword,
          phone: newOfficerPhone,
          locality: newOfficerLocality,
          district: newOfficerDistrict,
          rice: Number(newOfficerRice) || 0,
          wheat: Number(newOfficerWheat) || 0,
          fingerMillet: Number(newOfficerFingerMillet) || 0,
        }),
      });
      broadcastLocalChange({
        type: "DATA_CHANGED",
        entity: "officers",
        action: "CREATE",
      });
      setFormSuccess("Officer created successfully!");
      // Reset form fields
      setNewOfficerName("");
      setNewOfficerEmail("");
      setNewOfficerPassword("");
      setNewOfficerPhone("");
      setNewOfficerLocality("");
      setNewOfficerDistrict("Bengaluru Urban");
      setNewOfficerRice("1000");
      setNewOfficerWheat("800");
      setNewOfficerFingerMillet("500");
      // Reload lists
      await loadAdminData();
      // Close modal after brief delay
      setTimeout(() => {
        setShowAddOfficer(false);
        setFormSuccess("");
      }, 1500);
    } catch (err: any) {
      setFormError(err.message || "Failed to add officer.");
    } finally {
      setSubmittingOfficer(false);
    }
  };

  const handleDeleteOfficerConfirm = async () => {
    if (!officerToDelete) return;
    setDeletingOfficer(true);
    try {
      await apiFetch(`/api/admin/officers/${officerToDelete.id}`, {
        method: "DELETE",
      });
      broadcastLocalChange({
        type: "DATA_CHANGED",
        entity: "officers",
        action: "DELETE",
        id: officerToDelete.id,
      });
      setOfficerToDelete(null);
      await loadAdminData();
    } catch (err: any) {
      alert("Failed to delete officer: " + (err.message || "Unknown error"));
    } finally {
      setDeletingOfficer(false);
    }
  };

  const handleDeleteOfficer = (o: { id: string; name: string; locality?: string; email?: string }) => {
    setOfficerToDelete(o);
  };

  const handleSeedDatabaseConfirm = async () => {
    try {
      setSeedLoading(true);
      await apiFetch("/api/admin/seed", { method: "POST" });
      broadcastLocalChange({
        type: "DATA_CHANGED",
        entity: "all",
        action: "REFRESH",
      });
      setShowSeedModal(false);
      await loadAdminData();
    } catch (e: any) {
      alert("Seeding failed: " + (e.message || "Unknown error"));
    } finally {
      setSeedLoading(false);
    }
  };

  // ----------------------------------------------------
  // FILTER FORM LOGICS
  // ----------------------------------------------------
  
  // Applications Filters
  const filteredApplications = bplApplications.filter((app) => {
    const matchesSearch =
      app.fullName.toLowerCase().includes(appSearch.toLowerCase()) ||
      app.bplCardNumber.toLowerCase().includes(appSearch.toLowerCase()) ||
      app.applicationNumber.toLowerCase().includes(appSearch.toLowerCase()) ||
      (app.phone && app.phone.includes(appSearch)) ||
      (app.aadhaarNumber && app.aadhaarNumber.includes(appSearch));

    const matchesStatus = appStatusFilter === "all" || app.status === appStatusFilter;
    const matchesDistrict = appDistrictFilter === "all" || (app.district && app.district.toLowerCase() === appDistrictFilter.toLowerCase());

    return matchesSearch && matchesStatus && matchesDistrict;
  });

  const uniqueAppDistricts = Array.from(new Set(bplApplications.map((a) => a.district).filter(Boolean)));
  
  // Unique Customers deduplication guarantee by BPL Card Number
  const uniqueCustomersList = useMemo(() => {
    return Array.from(
      new Map(
        customers.map((c: any) => [
          (c.bplCardNumber || c.id || "").trim().toLowerCase(),
          c,
        ])
      ).values()
    );
  }, [customers]);

  // Customers Filters
  const filteredCustomers = uniqueCustomersList.filter((c) => {
    const matchesSearch = 
      (c.name || "").toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c.bplCardNumber || "").toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c.phone || "").includes(customerSearch);
    
    if (customerLocalityFilter === "all") return matchesSearch;
    return matchesSearch && c.areaOfficerLocality === customerLocalityFilter;
  });

  // Unique Locality names list for filter dropdown
  const uniqueLocalities = Array.from(new Set(uniqueCustomersList.map((c) => c.areaOfficerLocality).filter(Boolean)));

  // Officers Filters
  const filteredOfficers = officers.filter((o) => {
    return (
      o.name.toLowerCase().includes(officerSearch.toLowerCase()) ||
      o.email.toLowerCase().includes(officerSearch.toLowerCase()) ||
      o.locality.toLowerCase().includes(officerSearch.toLowerCase())
    );
  });

  // Distributions Filters
  const filteredDistributions = sortDistributionsRecentFirst(
    distributions.filter((d) => {
      const matchesOfficer = distOfficerFilter === "all" || d.areaOfficerId === distOfficerFilter;
      const matchesMonth = distMonthFilter === "all" || d.month === distMonthFilter;
      const matchesYear = distYearFilter === "all" || d.year.toString() === distYearFilter;
      return matchesOfficer && matchesMonth && matchesYear;
    })
  );

  // ----------------------------------------------------
  // RECHARTS CHART PLOTTING DATA GENERATION
  // ----------------------------------------------------
  
  // 1. Stock levels per Officer
  const barChartData = officerStocks.map((o) => ({
    name: o.name.split(" ")[0], // short name
    locality: o.locality,
    Rice: o.rice,
    Wheat: o.wheat,
    FingerMillet: o.fingerMillet || 0,
  }));

  // 2. Pie chart: aggregate stocks by type
  const aggregateStock = stats?.detailedStock || { rice: 0, wheat: 0, fingerMillet: 0 };
  const pieChartData = [
    { name: "Rice Grains", value: aggregateStock.rice, color: "#1e40af" },
    { name: "Wheat Flour", value: aggregateStock.wheat, color: "#f59e0b" },
    { name: "Finger Millet", value: aggregateStock.fingerMillet || 0, color: "#8b5cf6" },
  ];

  // 3. Line chart: Monthly distribution trends
  // Let's compute actual distributed counts per month from historical data
  const monthList = [
    "January", "February", "March", "April", "May", "June", 
    "July", "August", "September", "October", "November", "December"
  ];
  const lineChartData = monthList.map((m) => {
    const records = distributions.filter((d) => d.month === m && d.status === "distributed");
    let totalRice = 0, totalWheat = 0, totalMillet = 0;
    records.forEach((r) => {
      totalRice += r.items.rice || 0;
      totalWheat += r.items.wheat || 0;
      totalMillet += r.items.fingerMillet || 0;
    });
    return {
      month: m,
      "Rice Distributed (kg)": totalRice,
      "Wheat Distributed (kg)": totalWheat,
      "Finger Millet Distributed (kg)": totalMillet,
    };
  });

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0f172a] flex flex-col justify-center items-center">
        <div className="w-10 h-10 border-4 border-blue-900 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-600 dark:text-[#94a3b8] font-medium font-display">Authorizing National Administration Session...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-slate-50 dark:bg-[#0f172a] font-sans text-slate-900 dark:text-[#f8fafc] overflow-hidden">
      {/* Left Sidebar */}
      <aside className="w-64 bg-blue-900 text-white flex flex-col border-r border-blue-800 shrink-0 no-print">
        <div className="p-6 border-b border-blue-800 flex items-center space-x-3">
          <div className="w-8 h-8 bg-white rounded flex items-center justify-center">
            <Shield className="w-5 h-5 text-blue-900" />
          </div>
          <div>
            <span className="font-bold text-sm tracking-tight block">DFGDS ADMIN</span>
            <span className="text-[10px] text-blue-300 block">Ministry of Food Grain</span>
          </div>
        </div>
        
        {/* Navigation Links */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          <button
            onClick={() => setActiveTab("overview")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "overview" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <Building className="w-4 h-4 mr-3 text-blue-300" />
            National Overview
          </button>
          
          <button
            onClick={() => setActiveTab("customers")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "customers" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <Users className="w-4 h-4 mr-3 text-blue-300" />
            Cardholder Audits ({uniqueCustomersList.length})
          </button>

          <button
            onClick={() => setActiveTab("applications")}
            className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "applications" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <div className="flex items-center">
              <FileSpreadsheet className="w-4 h-4 mr-3 text-amber-300" />
              <span>BPL Applications</span>
            </div>
            {bplApplications.filter((a) => a.status === "pending").length > 0 ? (
              <span className="px-2 py-0.5 text-[10px] font-extrabold bg-amber-400 text-blue-950 rounded-full animate-pulse shadow-sm">
                {bplApplications.filter((a) => a.status === "pending").length}
              </span>
            ) : (
              <span className="text-[10px] text-blue-300 font-bold">
                {bplApplications.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("officers")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "officers" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <Building className="w-4 h-4 mr-3 text-blue-300" />
            Area Officers ({officers.length})
          </button>

          <button
            onClick={() => setActiveTab("distributions")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "distributions" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <CheckSquare className="w-4 h-4 mr-3 text-blue-300" />
            Ration Audit Logs
          </button>

          <button
            onClick={() => setActiveTab("graphs")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "graphs" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <TrendingUp className="w-4 h-4 mr-3 text-blue-300" />
            Statistical Curves
          </button>

          <button
            onClick={() => setActiveTab("drives")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "drives" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <Calendar className="w-4 h-4 mr-3 text-blue-300" />
            Drives {schedules.filter((s) => s.status === "Active").length > 0 ? `(${schedules.filter((s) => s.status === "Active").length})` : ""}
          </button>

          <button
            onClick={() => setActiveTab("grievances")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "grievances" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <MessageSquare className="w-4 h-4 mr-3 text-amber-300" />
            <span>System Grievances</span>
          </button>
        </nav>

        {/* Footer profile info */}
        <div className="p-4 bg-blue-950 border-t border-blue-800">
          <div className="flex items-center space-x-3 text-xs">
            <div className="w-8 h-8 bg-amber-400 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-blue-950">
              M
            </div>
            <div>
              <p className="font-semibold text-slate-100">Ministry Director</p>
              <p className="text-blue-400">System Admin</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Main Content Panel */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <header className="h-16 bg-white dark:bg-[#0f172a] border-b border-slate-200 dark:border-[#334155] flex items-center justify-between px-6 sm:px-7 shrink-0 no-print transition-colors duration-200">
          <div>
            <h1 className="text-lg font-bold text-slate-800 dark:text-white">Ministry Admin Dashboard</h1>
            <p className="text-[10px] text-slate-400 dark:text-[#94a3b8] font-medium">Directorate General of Public Allotments</p>
          </div>
          
          <div className="flex items-center space-x-3">
            <NotificationBell
              notifications={notifications}
              onMarkAsRead={handleMarkAsRead}
              onMarkAllRead={handleMarkAllRead}
              onClearAll={handleClearAll}
              onNavigateTab={(tab) => setActiveTab(tab as any)}
            />
            <ThemeToggle variant="header" />

            <button
              onClick={logout}
              className="flex items-center gap-2 px-3 py-1.5 bg-blue-900 hover:bg-blue-850 text-white rounded-lg text-xs font-semibold transition-all duration-150 border border-blue-850/80 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-amber-400" />
              Logout
            </button>
          </div>
        </header>

        {/* Inner Panel body */}
        <div className="flex-1 p-8 space-y-6">

          {/* TAB 1: OVERVIEW METRIC CARDS */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {/* Total Customers */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
                  <div className="flex justify-between items-start">
                    <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Total Customers</p>
                    <div className="p-2 bg-blue-50 text-blue-900 rounded-lg">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl md:text-3xl font-display font-bold text-slate-800 mt-2">{stats?.totalCustomers}</p>
                  <p className="text-[10px] text-emerald-600 font-bold mt-1">100% active BPL accounts</p>
                </div>

                {/* Total Officers */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
                  <div className="flex justify-between items-start">
                    <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Area Officers</p>
                    <div className="p-2 bg-amber-50 text-amber-700 rounded-lg">
                      <Building className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl md:text-3xl font-display font-bold text-slate-800 mt-2">{stats?.totalOfficers}</p>
                  <p className="text-[10px] text-blue-500 font-semibold mt-1">All monitoring locations online</p>
                </div>

                {/* Distributions */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
                  <div className="flex justify-between items-start">
                    <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Current Month Disbursed</p>
                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                      <CheckSquare className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl md:text-3xl font-display font-bold text-slate-800 mt-2">{stats?.thisMonthDistributions}</p>
                  <p className="text-[10px] text-slate-400 font-semibold mt-1">June 2026 distribution cycle</p>
                </div>

                {/* Total Stocks */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
                  <div className="flex justify-between items-start">
                    <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Warehouse Stocks</p>
                    <div className="p-2 bg-red-50 text-red-600 rounded-lg">
                      <Database className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl md:text-3xl font-display font-bold text-slate-800 mt-2">{stats?.totalGodownStock} <span className="text-xs font-normal text-slate-500">kg</span></p>
                  <p className="text-[10px] text-amber-600 font-bold mt-1">Sufficient supply indexes</p>
                </div>

                {/* Active Drives */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm">
                  <div className="flex justify-between items-start">
                    <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Active Drives</p>
                    <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                      <Calendar className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl md:text-3xl font-display font-bold text-slate-800 mt-2">
                    {schedules.filter((s) => s.status === "Active").length}
                  </p>
                  <p className="text-[10px] text-indigo-500 font-semibold mt-1">Ongoing distribution drives</p>
                </div>
              </div>

              {/* District performance overview logs */}
              <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base">District Godown Warehouse Inventories</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Review stock volumes assigned to active warehousing locations</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {officerStocks.map((o, i) => {
                    const totalS = o.rice + o.wheat + (o.fingerMillet || 0);
                    return (
                      <div key={i} className="border border-slate-100 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-display font-bold text-slate-800 text-sm">{o.locality}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">Assigned Officer: {o.name}</p>
                          </div>
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-800 border border-blue-100 rounded-full text-[10px] font-bold">
                            {totalS} kg Total
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-bold text-slate-600 pt-2 border-t border-slate-200/50">
                          <div className="bg-white p-1 rounded-lg border border-slate-200/60">
                            <span className="block text-slate-400 text-[8px] uppercase">Rice</span>
                            {o.rice}
                          </div>
                          <div className="bg-white p-1 rounded-lg border border-slate-200/60">
                            <span className="block text-slate-400 text-[8px] uppercase">Wheat</span>
                            {o.wheat}
                          </div>
                          <div className="bg-white p-1 rounded-lg border border-slate-200/60">
                            <span className="block text-slate-400 text-[8px] uppercase">Ragi (Millet)</span>
                            {o.fingerMillet || 0}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CUSTOMERS AUDITS */}
          {activeTab === "customers" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-50/50">
                <div className="w-full sm:max-w-xs relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search cardholders across India..."
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs text-slate-800 bg-white"
                  />
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <span className="text-xs text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5" />
                    Locality Area:
                  </span>
                  <select
                    value={customerLocalityFilter}
                    onChange={(e) => setCustomerLocalityFilter(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none font-medium"
                  >
                    <option value="all">All Localities</option>
                    {uniqueLocalities.map((loc, i) => (
                      <option key={i} value={loc}>{loc}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider bg-slate-50/20">
                      <th className="py-3 px-4">BPL Card</th>
                      <th className="py-3 px-4">Cardholder name</th>
                      <th className="py-3 px-4">Contact Phone</th>
                      <th className="py-3 px-4">Area Officer Location</th>
                      <th className="py-3 px-4">Full address</th>
                      <th className="py-3 px-4 text-center">Family Size</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredCustomers.map((c) => (
                      <tr key={c.bplCardNumber || c.id}>
                        <td className="py-4 px-4 font-mono font-bold text-slate-900">{c.bplCardNumber}</td>
                        <td className="py-4 px-4 text-slate-855 font-bold">{c.name}</td>
                        <td className="py-4 px-4 text-slate-500">{c.phone}</td>
                        <td className="py-4 px-4 text-blue-900 font-semibold">{c.areaOfficerName} ({c.areaOfficerLocality})</td>
                        <td className="py-4 px-4 text-slate-500 max-w-xs truncate">{c.address}</td>
                        <td className="py-4 px-4 text-center text-slate-800 font-bold">{c.familyMembers?.length || 0}</td>
                        <td className="py-4 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleEditCustomerClick(c)}
                              className="p-1.5 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-lg transition-all cursor-pointer inline-flex items-center justify-center"
                              title="Edit Cardholder Details"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setCustomerToDelete(c)}
                              className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-all cursor-pointer inline-flex items-center justify-center"
                              title="Delete Cardholder"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: OFFICERS MANAGEMENT */}
          {activeTab === "officers" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row gap-4 md:justify-between md:items-center bg-slate-50/50">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base">District Area Officers</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Perform performance checks and verify local storage volumes</p>
                </div>
                <div className="flex items-center gap-3 w-full md:w-auto">
                  <div className="relative w-full max-w-xs">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={officerSearch}
                      onChange={(e) => setOfficerSearch(e.target.value)}
                      placeholder="Search officer details..."
                      className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs text-slate-800 bg-white"
                    />
                  </div>
                  <button
                    onClick={() => setShowAddOfficer(true)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-all shadow-sm shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Officer
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider bg-slate-50/20">
                      <th className="py-3 px-4">Officer Name</th>
                      <th className="py-3 px-4">Official Email</th>
                      <th className="py-3 px-4">Locality Ward</th>
                      <th className="py-3 px-4">District</th>
                      <th className="py-3 px-4 text-center">Assigned Customers</th>
                      <th className="py-3 px-4">Warehouse Status</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredOfficers.map((o) => {
                      const totalStockL = o.godownStock.rice + o.godownStock.wheat + (o.godownStock.fingerMillet || 0);
                      const isLow = o.godownStock.rice < 200 || o.godownStock.wheat < 150 || (o.godownStock.fingerMillet || 0) < 100;
                      return (
                        <tr key={o.id}>
                          <td className="py-4 px-4 text-slate-900 font-bold flex items-center gap-2">
                            <Award className="w-4 h-4 text-amber-500" />
                            {o.name}
                          </td>
                          <td className="py-4 px-4 text-slate-500 font-semibold">{o.email}</td>
                          <td className="py-4 px-4 font-bold text-slate-700">{o.locality}</td>
                          <td className="py-4 px-4 text-slate-600">{o.district}</td>
                          <td className="py-4 px-4 text-center text-blue-900 font-bold">{o.customerCount || 0} BPL cards</td>
                          <td className="py-4 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isLow 
                                ? "bg-red-50 text-red-800 border border-red-200" 
                                : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            }`}>
                              {isLow ? `${totalStockL} kg (Low Stock)` : `${totalStockL} kg (Good)`}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleEditOfficerClick(o)}
                                className="p-1.5 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-lg transition-all cursor-pointer inline-flex items-center justify-center"
                                title="Edit Area Officer"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteOfficer(o)}
                                className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-all cursor-pointer inline-flex items-center justify-center"
                                title="Delete Area Officer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: DISTRIBUTION AUDITS */}
          {activeTab === "distributions" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row gap-4 justify-between items-center bg-slate-50/50">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base">Combined Audit Logs</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Examine transaction logs across all warehousing zones</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={distOfficerFilter}
                    onChange={(e) => setDistOfficerFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 font-semibold focus:outline-none"
                  >
                    <option value="all">All Wards</option>
                    {officers.map((o) => (
                      <option key={o.id} value={o.id}>{o.locality}</option>
                    ))}
                  </select>

                  <select
                    value={distMonthFilter}
                    onChange={(e) => setDistMonthFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 font-semibold focus:outline-none"
                  >
                    <option value="all">All Months</option>
                    <option value="March">March</option>
                    <option value="April">April</option>
                    <option value="May">May</option>
                    <option value="June">June</option>
                  </select>

                  <select
                    value={distYearFilter}
                    onChange={(e) => setDistYearFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 font-semibold focus:outline-none"
                  >
                    <option value="all">All Years</option>
                    <option value="2026">2026</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider bg-slate-50/20">
                      <th className="py-3 px-4">Cycle</th>
                      <th className="py-3 px-4">Ration Card No</th>
                      <th className="py-3 px-4">Beneficiary</th>
                      <th className="py-3 px-4">Authorized Officer</th>
                      <th className="py-3 px-4">locality</th>
                      <th className="py-3 px-4">quantities Disbursed</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredDistributions.map((d) => (
                      <tr key={d.id}>
                        <td className="py-4 px-4 text-slate-900 font-bold whitespace-nowrap">{d.month} {d.year}</td>
                        <td className="py-4 px-4 font-mono font-bold text-slate-500">{d.bplCardNumber}</td>
                        <td className="py-4 px-4 text-slate-850 font-bold">{d.customerName}</td>
                        <td className="py-4 px-4 text-slate-700">{d.areaOfficerName}</td>
                        <td className="py-4 px-4 text-slate-500">{d.locality}</td>
                        <td className="py-4 px-4 text-slate-650 font-semibold">
                          Rice: {d.items.rice}kg, Wheat: {d.items.wheat}kg, Finger Millet: {d.items.fingerMillet || 0}kg
                        </td>
                        <td className="py-4 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            d.status === "distributed" 
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}>
                            {d.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: RECHARTS STATISTICAL CURVES */}
          {activeTab === "graphs" && (
            <div className="space-y-6">
              
              {/* Row 1: Stock levels and Stock distribution item types */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Bar Chart */}
                <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                    <h3 className="font-display font-bold text-slate-800 text-sm flex items-center gap-1.5">
                      <BarChart3 className="w-4 h-4 text-blue-900" />
                      Warehouse Grain Reserves
                    </h3>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">by Locality officer</span>
                  </div>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 600 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        <Legend wrapperStyle={{ fontSize: 11, fontWeight: 500 }} />
                        <Bar dataKey="Rice" fill="#1e40af" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Wheat" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="FingerMillet" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Pie Chart */}
                <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                    <h3 className="font-display font-bold text-slate-800 text-sm flex items-center gap-1.5">
                      <PieIcon className="w-4 h-4 text-blue-900" />
                      Aggregate Reserves share
                    </h3>
                    <span className="text-[10px] text-slate-400 font-bold uppercase">by item type</span>
                  </div>
                  <div className="h-72 flex flex-col md:flex-row items-center justify-around">
                    <div className="w-full md:w-1/2 h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieChartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {pieChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value) => `${value} units`} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2 text-xs font-semibold text-slate-700">
                      {pieChartData.map((item, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }}></span>
                          <span className="text-slate-500">{item.name}:</span>
                          <span className="text-slate-800 font-bold">{item.value} units</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

              </div>

              {/* Row 2: Monthly distribution line chart */}
              <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                  <h3 className="font-display font-bold text-slate-800 text-sm flex items-center gap-1.5">
                    <LineIcon className="w-4 h-4 text-blue-900" />
                    Dispensation Trends
                  </h3>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">historical volume (kg)</span>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={lineChartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 10, fontWeight: 600 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11, fontWeight: 500 }} />
                      <Line type="monotone" dataKey="Rice Distributed (kg)" stroke="#1e40af" strokeWidth={2.5} activeDot={{ r: 6 }} />
                      <Line type="monotone" dataKey="Wheat Distributed (kg)" stroke="#f59e0b" strokeWidth={2.5} />
                      <Line type="monotone" dataKey="Finger Millet Distributed (kg)" stroke="#8b5cf6" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

            </div>
          )}

          {/* TAB 6: UPCOMING ALLOTMENT DRIVES / SCHEDULES */}
          {activeTab === "drives" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden animate-fadeIn">
              <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row gap-4 justify-between items-center bg-slate-50/50">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base">Allotment & Distribution Drives</h3>
                  <p className="text-xs text-slate-400 mt-0.5">National schedules and regional distribution programs scheduled by area officers</p>
                </div>
                <div className="flex gap-2 text-[11px] font-bold">
                  <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                    🟢 {schedules.filter((s) => s.status === "Active").length} Active Drives
                  </span>
                  <span className="bg-slate-100 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                    🔒 {schedules.filter((s) => s.status === "Completed").length} Completed
                  </span>
                </div>
              </div>

              {schedules.length === 0 ? (
                <div className="p-12 text-center text-slate-400">
                  <Calendar className="w-12 h-12 mx-auto stroke-1 mb-3 text-slate-300 animate-pulse" />
                  <p className="text-sm font-semibold">No drives scheduled</p>
                  <p className="text-xs text-slate-400 mt-0.5">Area officers have not declared any regional drives yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider bg-slate-50/20">
                        <th className="py-3 px-6">Status</th>
                        <th className="py-3 px-6">Drive Window</th>
                        <th className="py-3 px-6">Assigned Officer</th>
                        <th className="py-3 px-6">Locality / Center</th>
                        <th className="py-3 px-6">Timings</th>
                        <th className="py-3 px-6 whitespace-nowrap">Month Cycle</th>
                        <th className="py-3 px-6">Notice & Special Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {schedules.map((sched) => {
                        const isCompleted = sched.status === "Completed";
                        return (
                          <tr key={sched.id} className={`hover:bg-slate-50/50 transition-colors ${isCompleted ? 'bg-slate-50/40 opacity-80' : ''}`}>
                            <td className="py-4 px-6 whitespace-nowrap">
                              {isCompleted ? (
                                <span className="px-2.5 py-1 bg-slate-200 text-slate-700 border border-slate-300 rounded-md text-[10px] font-bold uppercase tracking-wider whitespace-nowrap inline-flex items-center">
                                  🔒 COMPLETED
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 bg-emerald-500 text-white rounded-md text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap inline-flex items-center">
                                  🟢 ACTIVE
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-slate-900 font-bold whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                {new Date(sched.scheduledDate).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short"
                                })}
                                {" — "}
                                {new Date(sched.endDate || sched.scheduledDate).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric"
                                })}
                              </div>
                            </td>
                            <td className="py-4 px-6 font-semibold text-slate-800 whitespace-nowrap">{sched.areaOfficerName}</td>
                            <td className="py-4 px-6 text-slate-900 font-bold">{sched.locality}</td>
                            <td className="py-4 px-6 text-slate-600 font-mono font-semibold whitespace-nowrap">{sched.startTime} - {sched.endTime}</td>
                            <td className="py-4 px-6 whitespace-nowrap">
                              <span className="px-2.5 py-1 bg-blue-50 text-blue-900 border border-blue-200/80 rounded-md text-xs font-bold whitespace-nowrap inline-flex items-center">
                                {sched.month} {sched.year}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-slate-500 max-w-sm truncate" title={sched.notes || "None"}>
                              {sched.notes || <span className="text-slate-300 italic">No notes</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: BPL CARD APPLICATIONS MANAGEMENT */}
          {activeTab === "applications" && (
            <div className="space-y-6 animate-fadeIn">
              {/* Page Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <div>
                  <h2 className="text-xl font-bold font-display text-slate-800 flex items-center gap-2">
                    <FileSpreadsheet className="w-6 h-6 text-blue-900" />
                    BPL Card Application Management
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Review, verify documents, and approve or reject new citizen BPL Card applications across districts.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={loadAdminData}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                    Refresh Requests
                  </button>
                </div>
              </div>

              {/* Metric Overview Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#334155] rounded-2xl p-5 shadow-sm">
                  <p className="text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">Total Applications</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-[#f8fafc] mt-1">{bplApplications.length}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Filed by citizens online</p>
                </div>

                <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 rounded-2xl p-5 shadow-sm">
                  <p className="text-amber-800 dark:text-amber-400 font-bold uppercase tracking-wider text-[10px]">Pending Approval</p>
                  <p className="text-2xl font-extrabold text-amber-950 dark:text-amber-200 mt-1">
                    {bplApplications.filter((a) => a.status === "pending").length}
                  </p>
                  <p className="text-[10px] text-amber-800/80 dark:text-amber-300/80 font-medium mt-1">Action required by Admin</p>
                </div>

                <div className="bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-5 shadow-sm">
                  <p className="text-[#14532D] dark:text-[#86EFAC] font-extrabold uppercase tracking-wider text-[10px]">Approved Cards</p>
                  <p className="text-2xl font-extrabold text-[#14532D] dark:text-emerald-100 mt-1">
                    {bplApplications.filter((a) => a.status === "approved").length}
                  </p>
                  <p className="text-[10px] text-[#166534] dark:text-[#86EFAC] font-semibold mt-1">Active BPL cardholders</p>
                </div>

                <div className="stat-card-rejected bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#334155] rounded-2xl p-5 shadow-sm">
                  <p className="stat-card-title text-red-700 dark:text-red-400 font-bold uppercase tracking-wider text-[10px]">Rejected Requests</p>
                  <p className="stat-card-value text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {bplApplications.filter((a) => a.status === "rejected").length}
                  </p>
                  <p className="stat-card-desc text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-1">Did not meet criteria</p>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
                {/* Search Bar */}
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search Application #, Name, Card #, Aadhaar..."
                    value={appSearch}
                    onChange={(e) => setAppSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-blue-900 focus:ring-1 focus:ring-blue-900"
                  />
                </div>

                {/* Filter Tabs */}
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <span className="text-xs font-semibold text-slate-500 mr-1 flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5" /> Status:
                  </span>
                  {(["all", "pending", "approved", "rejected"] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setAppStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                        appStatusFilter === st
                          ? "bg-blue-900 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {st === "all" ? "All Applications" : st}
                    </button>
                  ))}

                  {/* District Filter */}
                  <select
                    value={appDistrictFilter}
                    onChange={(e) => setAppDistrictFilter(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none bg-slate-50 text-slate-700 ml-2"
                  >
                    <option value="all">All Districts</option>
                    {uniqueAppDistricts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Applications Table */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                {filteredApplications.length === 0 ? (
                  <div className="p-12 text-center text-slate-400">
                    <FileSpreadsheet className="w-12 h-12 mx-auto stroke-1 mb-3 text-slate-300 animate-pulse" />
                    <p className="text-sm font-semibold">No BPL Card Applications Found</p>
                    <p className="text-xs text-slate-400 mt-1">Try resetting search filters or check back later.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider bg-slate-50/50">
                          <th className="py-3 px-6">App Ref #</th>
                          <th className="py-3 px-6">Applicant Name</th>
                          <th className="py-3 px-6">BPL Card #</th>
                          <th className="py-3 px-6">Income & Category</th>
                          <th className="py-3 px-6">Location</th>
                          <th className="py-3 px-6">Family Count</th>
                          <th className="py-3 px-6">Status</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                        {filteredApplications.map((app) => (
                          <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-4 px-6 whitespace-nowrap">
                              <span className="badge-reference-id block w-fit mb-1">{app.applicationNumber}</span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(app.appliedAt).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric"
                                })}
                              </span>
                            </td>
                            <td className="py-4 px-6 font-semibold text-slate-900">
                              <div>
                                <p className="font-bold text-slate-900">{app.fullName}</p>
                                <p className="text-[10px] text-slate-400 font-mono">Aadhaar: {app.aadhaarNumber}</p>
                              </div>
                            </td>
                            <td className="py-4 px-6 font-bold text-slate-800 font-mono">
                              {app.bplCardNumber}
                            </td>
                            <td className="py-4 px-6 whitespace-nowrap">
                              <span className="px-2 py-0.5 bg-[#14532D] text-[#DCFCE7] border border-[#166534] rounded text-[10px] font-bold block w-fit shadow-2xs badge-bpl-income">
                                ₹{app.annualIncome?.toLocaleString("en-IN") || "75,000"} / yr
                              </span>
                              <span className="text-[10px] text-slate-500 block mt-0.5">
                                {app.casteCategory || "General"} • {app.occupation || "N/A"}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <p className="font-semibold text-slate-800">{app.district}</p>
                              <p className="text-[10px] text-slate-400">{app.village || app.taluk}</p>
                            </td>
                            <td className="py-4 px-6 text-slate-800 font-bold">
                              {app.familyMembers?.length || 1} Member(s)
                            </td>
                            <td className="py-4 px-6 whitespace-nowrap">
                              {app.status === "pending" && (
                                <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1 w-fit">
                                  ⏳ Pending Review
                                </span>
                              )}
                              {app.status === "approved" && (
                                <span className="px-2.5 py-1 bg-[#14532D] text-[#DCFCE7] border border-[#166534] rounded-lg text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1 w-fit shadow-2xs badge-green-contrast">
                                  <CheckCircle2 className="w-3 h-3 text-[#86EFAC]" /> Approved
                                </span>
                              )}
                              {app.status === "rejected" && (
                                <span className="px-2.5 py-1 bg-rose-100 text-rose-900 border border-rose-300 rounded-lg text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1 w-fit">
                                  <XCircle className="w-3 h-3 text-rose-700" /> Rejected
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => {
                                    setSelectedApp(app);
                                    setRejectionReasonInput(app.rejectionReason || "");
                                    setReviewNotes(app.officerNotes || "");
                                  }}
                                  className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-amber-300" />
                                  Review & Action
                                </button>
                                <button
                                  onClick={() => setAppToDelete(app)}
                                  title="Delete Application (Admin Only)"
                                  className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 rounded-lg transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 8: SYSTEM-WIDE PUBLIC GRIEVANCES MANAGEMENT */}
          {activeTab === "grievances" && (
            <div className="space-y-6 animate-fadeIn">
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <div>
                  <h2 className="text-xl font-bold font-display text-slate-800 flex items-center gap-2">
                    <MessageSquare className="w-6 h-6 text-blue-900" />
                    National Public Grievance Redressal Audit
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    System-wide grievance monitoring across all wards, officers, and ration distribution centers.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={loadAdminData}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                    Refresh Grievances
                  </button>
                </div>
              </div>

              {/* Status Metric Overview */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#334155] rounded-2xl p-4 shadow-sm">
                  <p className="text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">Total Tickets</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{grievances.length}</p>
                </div>
                <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 rounded-2xl p-4 shadow-sm">
                  <p className="text-amber-800 dark:text-amber-400 font-bold uppercase tracking-wider text-[10px]">Pending Resolution</p>
                  <p className="text-2xl font-extrabold text-amber-950 dark:text-amber-200 mt-1">
                    {grievances.filter((g) => g.status === "Pending").length}
                  </p>
                </div>
                <div className="bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 rounded-2xl p-4 shadow-sm">
                  <p className="text-blue-800 dark:text-blue-400 font-bold uppercase tracking-wider text-[10px]">In Progress</p>
                  <p className="text-2xl font-extrabold text-blue-950 dark:text-blue-200 mt-1">
                    {grievances.filter((g) => g.status === "In Progress").length}
                  </p>
                </div>
                <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 rounded-2xl p-4 shadow-sm">
                  <p className="text-emerald-800 dark:text-emerald-400 font-bold uppercase tracking-wider text-[10px]">Resolved</p>
                  <p className="text-2xl font-extrabold text-emerald-950 dark:text-emerald-200 mt-1">
                    {grievances.filter((g) => g.status === "Resolved").length}
                  </p>
                </div>
                <div className="stat-card-rejected bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#334155] rounded-2xl p-4 shadow-sm">
                  <p className="stat-card-title text-red-700 dark:text-red-400 font-bold uppercase tracking-wider text-[10px]">Rejected</p>
                  <p className="stat-card-value text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {grievances.filter((g) => g.status === "Rejected").length}
                  </p>
                </div>
              </div>

              {/* Controls & Search */}
              <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
                  {(["All", "Pending", "In Progress", "Resolved", "Rejected"] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setAdminGrvFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        adminGrvFilter === st
                          ? "bg-blue-900 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search ticket #, citizen name, officer..."
                    value={adminGrvSearch}
                    onChange={(e) => setAdminGrvSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-900/10"
                  />
                </div>
              </div>

              {/* Grievance Table */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                {grievances.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 space-y-2">
                    <MessageSquare className="w-10 h-10 mx-auto text-slate-300" />
                    <p className="text-sm font-semibold">No Grievances Filed in System</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider bg-slate-50/50">
                          <th className="py-3 px-4">Ticket #</th>
                          <th className="py-3 px-4">Citizen & Ration Card</th>
                          <th className="py-3 px-4">Assigned Officer / Ward</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Details / Complaint</th>
                          <th className="py-3 px-4">Officer Reply</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Filed On</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                        {grievances
                          .filter((g) => adminGrvFilter === "All" || g.status === adminGrvFilter)
                          .filter((g) => {
                            if (!adminGrvSearch.trim()) return true;
                            const q = adminGrvSearch.toLowerCase();
                            return (
                              g.ticketNumber.toLowerCase().includes(q) ||
                              g.citizenName.toLowerCase().includes(q) ||
                              g.officerName.toLowerCase().includes(q) ||
                              g.locality.toLowerCase().includes(q) ||
                              g.category.toLowerCase().includes(q)
                            );
                          })
                          .map((grv) => (
                            <tr key={grv.id} className="hover:bg-slate-50/60 transition-colors">
                              <td className="py-4 px-4 whitespace-nowrap">
                                <span className="badge-grievance-id">#{grv.ticketNumber}</span>
                              </td>
                              <td className="py-4 px-4">
                                <p className="font-bold text-slate-900">{grv.citizenName}</p>
                                <p className="font-mono text-[10px] text-slate-400">Card: {grv.rationCardNo}</p>
                              </td>
                              <td className="py-4 px-4">
                                <p className="font-bold text-blue-950">{grv.officerName}</p>
                                <p className="text-[10px] text-slate-500">{grv.locality}</p>
                              </td>
                              <td className="py-4 px-4 font-semibold text-slate-800">
                                {grv.category}
                              </td>
                              <td className="py-4 px-4 max-w-xs">
                                <p className="text-slate-600 line-clamp-2 italic">"{grv.message}"</p>
                              </td>
                              <td className="py-4 px-4 max-w-xs">
                                {grv.officerReply ? (
                                  <p className="text-emerald-800 font-medium line-clamp-2">
                                    "{grv.officerReply}"
                                  </p>
                                ) : (
                                  <span className="text-slate-400 italic text-[11px]">No reply yet</span>
                                )}
                              </td>
                              <td className="py-4 px-4 whitespace-nowrap">
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                                  grv.status === "Pending" ? "bg-amber-50 text-amber-800 border-amber-200" :
                                  grv.status === "In Progress" ? "bg-blue-50 text-blue-800 border-blue-200" :
                                  grv.status === "Resolved" ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                                  "bg-rose-50 text-rose-800 border-rose-200"
                                }`}>
                                  {grv.status}
                                </span>
                              </td>
                              <td className="py-4 px-4 whitespace-nowrap text-slate-400 text-[10px] font-mono">
                                {new Date(grv.createdAt).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </main>

      {/* BPL Application Inspection & Review Modal */}
      {selectedApp && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto no-print" onClick={() => setSelectedApp(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-100 my-8 flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="bg-blue-900 text-white px-6 py-4 flex justify-between items-center shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-bold text-base">Application Verification & Audit</h3>
                  <span className="px-2 py-0.5 bg-blue-800 text-amber-300 font-mono text-xs font-bold rounded">
                    Ref: {selectedApp.applicationNumber}
                  </span>
                </div>
                <p className="text-[11px] text-blue-200 mt-0.5">Ministry of Food Grain & Civil Supplies Verification Portal</p>
              </div>
              <button
                onClick={() => setSelectedApp(null)}
                className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-700">
              {/* Banner Status */}
              <div className={`p-4 rounded-xl border flex items-center justify-between ${
                selectedApp.status === "pending"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : selectedApp.status === "approved"
                  ? "bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-[#14532D] dark:text-[#DCFCE7]"
                  : "bg-rose-50 border-rose-200 text-rose-900"
              }`}>
                <div>
                  <p className="font-bold text-sm uppercase tracking-wider flex items-center gap-1.5">
                    {selectedApp.status === "pending" && "⏳ Application Awaiting Administrative Decision"}
                    {selectedApp.status === "approved" && "✅ BPL Ration Card Approved & Cardholder Account Activated"}
                    {selectedApp.status === "rejected" && "❌ Application Rejected by Directorate"}
                  </p>
                  <p className="text-[11px] mt-0.5 opacity-90">
                    Submitted on {new Date(selectedApp.appliedAt).toLocaleString()} • Assigned Card #: <span className="font-bold font-mono">{selectedApp.bplCardNumber}</span>
                  </p>
                </div>
                <span className="text-xs font-extrabold uppercase px-3 py-1 rounded-lg bg-white/80 dark:bg-slate-900/80 shadow-xs border">
                  {selectedApp.status}
                </span>
              </div>

              {/* Section 1: Applicant Personal & Livelihood Details */}
              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200/80 space-y-3">
                <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider text-blue-950 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-blue-900" />
                  1. Applicant & Socio-Economic Profile
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Full Name</p>
                    <p className="font-bold text-slate-900 text-sm">{selectedApp.fullName}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Aadhaar Number</p>
                    <p className="font-bold text-slate-800 font-mono">{selectedApp.aadhaarNumber}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Mobile Phone</p>
                    <p className="font-bold text-slate-800 font-mono">{selectedApp.phone}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Annual Household Income</p>
                    <p className="font-extrabold bg-[#14532D] text-[#DCFCE7] border border-[#166534] px-2.5 py-1 rounded-md w-fit text-xs shadow-xs badge-bpl-income inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
                      ₹{selectedApp.annualIncome?.toLocaleString("en-IN") || "75,000"} / year (BPL Qualified)
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Occupation</p>
                    <p className="font-bold text-slate-800">{selectedApp.occupation || "Marginal Worker / Laborer"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Caste Category</p>
                    <p className="font-bold text-slate-800">{selectedApp.casteCategory || "General"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Gender & DOB</p>
                    <p className="font-semibold text-slate-800">{selectedApp.gender || "Male"} • {selectedApp.dob || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Portal Username</p>
                    <p className="font-mono font-bold text-slate-800">{selectedApp.username || "N/A"}</p>
                  </div>
                </div>
              </div>

              {/* Section 2: Residential Address & Assigned Officer */}
              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200/80 space-y-3">
                <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider text-blue-950 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-blue-900" />
                  2. Residential Address & Jurisdiction
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  <div className="col-span-2">
                    <p className="text-slate-400 font-semibold text-[10px]">Street Address / House No</p>
                    <p className="font-semibold text-slate-900">{selectedApp.houseNo ? `${selectedApp.houseNo}, ` : ""}{selectedApp.street || ""}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">District & Taluk</p>
                    <p className="font-bold text-slate-900">{selectedApp.district} ({selectedApp.taluk || "N/A"})</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Village / Ward / Locality</p>
                    <p className="font-semibold text-slate-800">{selectedApp.village || "Central Ward"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">PIN Code</p>
                    <p className="font-bold font-mono text-slate-800">{selectedApp.pinCode}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-semibold text-[10px]">Assigned Area Licensing Officer</p>
                    <p className="font-bold text-blue-900">{selectedApp.areaOfficerName || "Regional Officer"}</p>
                  </div>
                </div>
              </div>

              {/* Section 3: Family Members Roster */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider text-blue-950 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-900" />
                  3. Household Family Composition ({selectedApp.familyMembers?.length || 1} Members)
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-500 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-2 px-4">#</th>
                        <th className="py-2 px-4">Member Name</th>
                        <th className="py-2 px-4">Relationship</th>
                        <th className="py-2 px-4">Age / Gender</th>
                        <th className="py-2 px-4">Aadhaar Number</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedApp.familyMembers || []).map((m: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-2.5 px-4 font-bold text-slate-800">{m.name}</td>
                          <td className="py-2.5 px-4 text-slate-600 font-medium">{m.relation}</td>
                          <td className="py-2.5 px-4 text-slate-600">{m.age} yrs • {m.gender || "N/A"}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-800 font-bold">{m.aadhaar || selectedApp.aadhaarNumber}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 4: Submitted Verification Documents */}
              <div className="space-y-2">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider text-blue-950 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-blue-900" />
                    4. Attached Documents Verification Checklist
                  </h4>
                  <span className="text-[10px] text-slate-500 font-semibold">
                    Click "View" to inspect original citizen documents & images
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {((selectedApp.documents && selectedApp.documents.length > 0)
                    ? selectedApp.documents
                    : [
                        { key: "identityProof", name: "Identity Proof (Aadhaar Card / Voter ID)", fileName: `Aadhaar_${(selectedApp.fullName || "Applicant").replace(/\s+/g, "_")}.pdf`, uploaded: true, required: true },
                        { key: "incomeCert", name: "Income Certificate (Revenue / Tahsildar)", fileName: `Income_Cert_${(selectedApp.fullName || "Applicant").replace(/\s+/g, "_")}.pdf`, uploaded: true, required: true },
                        { key: "addressProof", name: "Proof of Residence (Electricity Bill / Domicile)", fileName: `Domicile_Proof_${selectedApp.district || "District"}.pdf`, uploaded: true, required: true },
                        { key: "selfDeclaration", name: "Signed Self Declaration Affidavit", fileName: `Affidavit_Signed_${(selectedApp.fullName || "Applicant").replace(/\s+/g, "_")}.pdf`, uploaded: true, required: true }
                      ]
                  ).map((doc: any, idx: number) => {
                    const isDocUploaded = Boolean(
                      doc.uploaded === true ||
                      (doc.uploaded !== false && Boolean(doc.fileData)) ||
                      (doc.uploaded !== false && doc.fileName && doc.fileName !== "Not Uploaded" && !doc.key?.toLowerCase().includes("caste"))
                    );
                    const isImage = Boolean(
                      (doc.fileType && doc.fileType.startsWith("image/")) ||
                      (doc.fileData && String(doc.fileData).startsWith("data:image/")) ||
                      /\.(jpe?g|png|webp|gif|bmp|svg)$/i.test(doc.fileName || "")
                    );
                    const hasFileData = Boolean(doc.fileData && String(doc.fileData).startsWith("data:"));

                    if (!isDocUploaded || doc.uploaded === false || doc.fileName === "Not Uploaded") {
                      return (
                        <div key={idx} className="p-3 bg-slate-50/70 border border-dashed border-slate-300 rounded-xl flex items-center justify-between transition-all">
                          <div className="flex items-center gap-2.5 overflow-hidden mr-2">
                            <div className="w-10 h-10 rounded-lg bg-slate-200/80 border border-slate-300 text-slate-400 shrink-0 flex items-center justify-center font-bold">
                              <FileX className="w-5 h-5 text-slate-400" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-bold text-slate-700 text-[11px] truncate">{doc.name || doc.title || "Optional Document"}</p>
                                <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-[9px] rounded">
                                  {doc.required ? "Not Uploaded *" : "Not Uploaded (Optional)"}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">No file submitted by citizen</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setDocZoom(1);
                                setDocRotate(0);
                                setViewingDocument({ doc, app: selectedApp });
                              }}
                              className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                              title="Inspect Status"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Details</span>
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={idx} className="p-3 bg-slate-50 border border-slate-200/90 rounded-xl flex items-center justify-between hover:border-blue-300 transition-all shadow-2xs">
                        <div className="flex items-center gap-2.5 overflow-hidden mr-2">
                          {hasFileData && isImage ? (
                            <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#166534] bg-slate-100 shrink-0 flex items-center justify-center relative shadow-2xs">
                              <img
                                src={doc.fileData}
                                alt={doc.name || "Upload Thumbnail"}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-blue-100/70 border border-blue-200 text-blue-800 shrink-0 flex items-center justify-center font-bold">
                              <FileText className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 text-[11px] truncate">{doc.name || doc.title || "Mandatory Proof"}</p>
                            <p className="text-[10px] text-slate-500 font-mono truncate">{doc.fileName || "Uploaded_Document.pdf"}</p>
                            {hasFileData && (
                              <span className="inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 bg-[#14532D] text-[#DCFCE7] border border-[#166534] font-bold text-[9px] rounded-md tracking-wide shadow-2xs badge-uploaded-doc">
                                <CheckCircle2 className="w-2.5 h-2.5 text-[#86EFAC] shrink-0" />
                                <span>{isImage ? "Uploaded Image" : "Uploaded File"} {doc.fileSize ? `(${((doc.fileSize) / 1024).toFixed(0)} KB)` : ""}</span>
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setDocZoom(1);
                              setDocRotate(0);
                              setViewingDocument({ doc, app: selectedApp });
                            }}
                            className="px-2.5 py-1.5 bg-blue-900 hover:bg-blue-800 text-white text-[10px] font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                            title="Inspect Uploaded Document"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                          {hasFileData && (
                            <button
                              type="button"
                              onClick={() => handleDownloadDoc(doc, selectedApp)}
                              className="p-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold rounded-lg transition-all flex items-center cursor-pointer"
                              title="Download Document"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 5: Admin Review & Decision Action Box */}
              <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-200/80 space-y-3">
                <h4 className="font-bold text-blue-950 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-blue-900" />
                  5. Administrative Decision & Approval Actions
                </h4>

                {selectedApp.status === "rejected" && selectedApp.rejectionReason && (
                  <div className="p-3 bg-rose-100/80 border border-rose-300 rounded-lg text-rose-900 font-medium text-xs">
                    <strong>Rejection Reason:</strong> {selectedApp.rejectionReason}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-700">Administrative Notes / Remarks</label>
                  <input
                    type="text"
                    placeholder="e.g. All documents verified against Revenue database. Eligible for BPL allotment."
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white focus:outline-none focus:border-blue-900"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-700">Rejection Reason (Required only if rejecting)</label>
                  <input
                    type="text"
                    placeholder="e.g. Annual income exceeds ₹1,20,000 threshold or invalid income certificate."
                    value={rejectionReasonInput}
                    onChange={(e) => setRejectionReasonInput(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePrintSummary(selectedApp)}
                      className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print Summary
                    </button>
                    <button
                      type="button"
                      onClick={() => setAppToDelete(selectedApp)}
                      className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Application
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleUpdateAppStatus(selectedApp.id, "rejected")}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject Application
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleUpdateAppStatus(selectedApp.id, "approved")}
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                    >
                      {actionLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Approve & Issue BPL Card
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Application Confirmation Modal (Admin Only) */}
      {appToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto no-print" onClick={() => !deletingApp && setAppToDelete(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
            <div className="bg-rose-600 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-6 h-6 text-rose-100" />
                <h3 className="font-display font-bold text-base">Confirm Application Deletion</h3>
              </div>
              <button
                onClick={() => setAppToDelete(null)}
                disabled={deletingApp}
                className="p-1 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to permanently delete this BPL Application? This action is strictly restricted to <strong>District Administrators</strong> and cannot be undone.
              </p>

              <div className="bg-rose-50/80 p-3.5 rounded-xl border border-rose-200/80 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Applicant Name:</span>
                  <span className="font-bold text-slate-900">{appToDelete.fullName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Application Ref No:</span>
                  <span className="badge-reference-id">{appToDelete.applicationNumber}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">BPL Card No:</span>
                  <span className="font-mono font-bold text-slate-900">{appToDelete.bplCardNumber}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">District & Village:</span>
                  <span className="font-bold text-slate-900">{appToDelete.district} ({appToDelete.village || appToDelete.taluk || "N/A"})</span>
                </div>
              </div>

              <div className="flex gap-3 justify-end items-center pt-2">
                <button
                  type="button"
                  onClick={() => setAppToDelete(null)}
                  disabled={deletingApp}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingApp}
                  onClick={() => handleDeleteBPLApp(appToDelete)}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {deletingApp ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  Yes, Delete Application
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Officer Modal */}
      {showAddOfficer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto cursor-pointer no-print" onClick={() => setShowAddOfficer(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-100 cursor-default flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="bg-blue-900 text-white px-6 py-4 flex justify-between items-center">
              <div>
                <h4 className="font-display font-bold text-sm">Add New Area Rationing Officer</h4>
                <p className="text-[10px] text-blue-200 mt-0.5">Register a verified rationing licensing official to a regional ward</p>
              </div>
              <button
                onClick={() => setShowAddOfficer(false)}
                className="p-1.5 hover:bg-white/10 text-white/85 hover:text-white rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddOfficer} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 text-red-800 text-xs rounded-lg border border-red-200 font-medium">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg border border-emerald-200 font-medium">
                  {formSuccess}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Officer Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rajesh Kumar"
                    value={newOfficerName}
                    onChange={(e) => setNewOfficerName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Official Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. rajesh@grain.gov.in"
                    value={newOfficerEmail}
                    onChange={(e) => setNewOfficerEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Login Password *</label>
                  <div className="relative">
                    <input
                      type={showNewOfficerPassword ? "text" : "password"}
                      required
                      placeholder="••••••••"
                      value={newOfficerPassword}
                      onChange={(e) => setNewOfficerPassword(e.target.value)}
                      className="w-full pl-3 pr-9 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewOfficerPassword(!showNewOfficerPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-0.5 focus:outline-none cursor-pointer"
                      title={showNewOfficerPassword ? "Hide password" : "Show password"}
                      aria-label={showNewOfficerPassword ? "Hide password" : "Show password"}
                    >
                      {showNewOfficerPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Contact Phone</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-slate-500 font-bold font-mono text-[10px]">+91</span>
                    <input
                      type="tel"
                      maxLength={10}
                      placeholder="e.g. 9876543210"
                      value={newOfficerPhone}
                      onChange={(e) => setNewOfficerPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-mono font-semibold"
                    />
                  </div>
                  {newOfficerPhone && newOfficerPhone.length !== 10 && (
                    <p className="text-[10px] text-red-500 font-semibold mt-0.5">Mobile number must be exactly 10 digits</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Locality Ward *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Indiranagar Sector 4"
                    value={newOfficerLocality}
                    onChange={(e) => setNewOfficerLocality(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">District *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bengaluru Urban"
                    value={newOfficerDistrict}
                    onChange={(e) => setNewOfficerDistrict(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h5 className="text-[11px] font-bold text-blue-900 uppercase mb-3">Initial Warehouse Stock (kg)</h5>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Rice (kg)</label>
                    <input
                      type="number"
                      value={newOfficerRice}
                      onChange={(e) => setNewOfficerRice(e.target.value)}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none text-slate-800 text-center"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Wheat (kg)</label>
                    <input
                      type="number"
                      value={newOfficerWheat}
                      onChange={(e) => setNewOfficerWheat(e.target.value)}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none text-slate-800 text-center"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Finger Millet (kg)</label>
                    <input
                      type="number"
                      value={newOfficerFingerMillet}
                      onChange={(e) => setNewOfficerFingerMillet(e.target.value)}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none text-slate-800 text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Submit / Action Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddOfficer(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingOfficer}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-850 text-white text-xs font-bold rounded-lg transition-all disabled:opacity-50 cursor-pointer"
                >
                  {submittingOfficer ? "Creating..." : "Create Area Officer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-lg w-full overflow-hidden flex flex-col my-8">
            {/* Header */}
            <div className="bg-blue-900 text-white p-6 flex justify-between items-center shrink-0">
              <div>
                <h4 className="font-display font-bold text-sm">Modify BPL Cardholder details</h4>
                <p className="text-[10px] text-blue-200 mt-0.5">Card Number: {editingCustomer.bplCardNumber}</p>
              </div>
              <button
                onClick={() => setEditingCustomer(null)}
                className="p-1.5 hover:bg-white/10 text-white/85 hover:text-white rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveCustomer} className="p-6 space-y-4 overflow-y-auto max-h-[70vh] text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Head of Household *</label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={editCustName}
                    onChange={(e) => setEditCustName(e.target.value.replace(/[^a-zA-Z\s.']/g, ""))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Contact Phone *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-slate-500 font-bold font-mono text-[10px]">+91</span>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      pattern="^\d{10}$"
                      placeholder="e.g. 9876543210"
                      value={editCustPhone}
                      onChange={(e) => setEditCustPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-mono font-semibold"
                    />
                  </div>
                  {editCustPhone && editCustPhone.length !== 10 && (
                    <p className="text-[10px] text-red-500 font-semibold mt-0.5">Contact phone must be exactly 10 digits</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase">Residential Address *</label>
                <textarea
                  required
                  rows={2}
                  value={editCustAddress}
                  onChange={(e) => setEditCustAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">BPL Card Number *</label>
                  <input
                    type="text"
                    required
                    value={editCustCardNumber}
                    onChange={(e) => setEditCustCardNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-mono font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Ration Status</label>
                  <select
                    value={editCustActive ? "active" : "inactive"}
                    onChange={(e) => setEditCustActive(e.target.value === "active")}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-bold"
                  >
                    <option value="active">Active (Permit disbursement)</option>
                    <option value="inactive">Suspended (Block disbursement)</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <h5 className="text-[11px] font-bold text-blue-900 uppercase mb-2">Per-Person Ration scale (kg)</h5>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Rice (kg)</label>
                    <input
                      type="number"
                      value={editCustRice}
                      onChange={(e) => setEditCustRice(Number(e.target.value))}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none text-slate-800 text-center font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Wheat (kg)</label>
                    <input
                      type="number"
                      value={editCustWheat}
                      onChange={(e) => setEditCustWheat(Number(e.target.value))}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none text-slate-800 text-center font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Finger Millet (kg)</label>
                    <input
                      type="number"
                      value={editCustFingerMillet}
                      onChange={(e) => setEditCustFingerMillet(Number(e.target.value))}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none text-slate-800 text-center font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <h5 className="text-[11px] font-bold text-blue-900 uppercase mb-2">Registered Family Members ({editCustFamily.length})</h5>
                
                {/* Family member list (Read-Only) */}
                {editCustFamily.length > 0 ? (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto mb-3 pr-1">
                    {editCustFamily.map((member, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-slate-50 border border-slate-100 px-3 py-2 rounded-lg text-xs">
                        <div>
                          <span className="font-semibold text-slate-800">{member.name}</span>
                          <span className="text-[10px] text-slate-500 ml-2">({member.relation}, Age: {member.age})</span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold border border-emerald-200/60 rounded">Verified</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400 text-[10px] italic mb-3">No other family members registered under this household card.</p>
                )}

                <div className="p-2.5 bg-slate-50 border border-slate-200/60 rounded-xl text-[11px] text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-800">ℹ️ Family Member Administration Notice</p>
                  <p className="text-[10px] leading-relaxed text-slate-500">
                    To prevent unauthorized modifications, family member additions are restricted for Admin. Cardholders must submit official addition requests to their assigned Area Officer for Aadhaar verification.
                  </p>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCustomer}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center"
                >
                  {savingCustomer ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Officer Modal */}
      {editingOfficer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between rounded-t-2xl shrink-0">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-300" />
                  Edit Area Officer Details
                </h3>
                <p className="text-[10px] text-blue-200 mt-0.5">Officer ID: {editingOfficer.id}</p>
              </div>
              <button
                onClick={() => setEditingOfficer(null)}
                className="p-1.5 hover:bg-white/10 text-white/85 hover:text-white rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveOfficer} className="p-6 space-y-4 overflow-y-auto max-h-[70vh] text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Officer Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={editOffName}
                    onChange={(e) => setEditOffName(e.target.value.replace(/[^a-zA-Z\s.']/g, ""))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Official Email *</label>
                  <input
                    type="email"
                    required
                    value={editOffEmail}
                    onChange={(e) => setEditOffEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Contact Phone</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-slate-500 font-bold font-mono text-[10px]">+91</span>
                    <input
                      type="tel"
                      maxLength={10}
                      placeholder="e.g. 9876543210"
                      value={editOffPhone}
                      onChange={(e) => setEditOffPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-mono font-semibold"
                    />
                  </div>
                  {editOffPhone && editOffPhone.length !== 10 && (
                    <p className="text-[10px] text-red-500 font-semibold mt-0.5">Mobile number must be exactly 10 digits</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Locality Ward *</label>
                  <input
                    type="text"
                    required
                    value={editOffLocality}
                    onChange={(e) => setEditOffLocality(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">District *</label>
                  <input
                    type="text"
                    required
                    value={editOffDistrict}
                    onChange={(e) => setEditOffDistrict(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Account Status</label>
                  <select
                    value={editOffActive ? "active" : "inactive"}
                    onChange={(e) => setEditOffActive(e.target.value === "active")}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                  >
                    <option value="active">Active / Authorized</option>
                    <option value="inactive">Suspended / Inactive</option>
                  </select>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-150 space-y-3">
                <h4 className="font-bold text-slate-700 text-xs flex items-center gap-1.5 pb-1.5 border-b border-slate-200">
                  <Warehouse className="w-4 h-4 text-blue-900" />
                  Warehouse Stock Inventory (kg)
                </h4>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Fine Rice</label>
                    <input
                      type="number"
                      min={0}
                      value={editOffRice}
                      onChange={(e) => setEditOffRice(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none bg-white text-slate-800 font-semibold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Wheat Grain</label>
                    <input
                      type="number"
                      min={0}
                      value={editOffWheat}
                      onChange={(e) => setEditOffWheat(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none bg-white text-slate-800 font-semibold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Ragi Millet</label>
                    <input
                      type="number"
                      min={0}
                      value={editOffFingerMillet}
                      onChange={(e) => setEditOffFingerMillet(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none bg-white text-slate-800 font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* Error messages */}
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                  {formError}
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingOfficer(null)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-lg transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOfficer}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center"
                >
                  {savingOfficer ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Viewer Modal for Admin */}
      {viewingDocument && (
        <div
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto no-print"
          onClick={() => setViewingDocument(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[92vh] my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Header Bar */}
            <div className="bg-slate-900 text-white px-5 sm:px-6 py-3.5 flex items-center justify-between shrink-0 border-b border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
                  {viewingDocument.doc.uploaded === false || viewingDocument.doc.fileName === "Not Uploaded" ? (
                    <FileX className="w-5 h-5 text-amber-400" />
                  ) : viewingDocument.doc.fileData && String(viewingDocument.doc.fileData).startsWith("data:image/") ? (
                    <ImageIcon className="w-5 h-5" />
                  ) : (
                    <FileText className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-sm text-white truncate">
                    {viewingDocument.doc.name || viewingDocument.doc.title || "Verification Document"}
                  </h3>
                  <p className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5 font-mono truncate">
                    <span className="truncate max-w-[180px] sm:max-w-[280px]">
                      {viewingDocument.doc.fileName || (viewingDocument.doc.uploaded === false ? "Not Uploaded" : "Uploaded_Document.pdf")}
                    </span>
                    <span>•</span>
                    {viewingDocument.doc.uploaded === false || viewingDocument.doc.fileName === "Not Uploaded" ? (
                      <span className="text-amber-400 font-semibold flex items-center gap-1 shrink-0">
                        <AlertCircle className="w-3 h-3 text-amber-400" />
                        {viewingDocument.doc.required ? "Not Uploaded *" : "Not Uploaded (Optional)"}
                      </span>
                    ) : (
                      <span className="text-emerald-400 font-semibold flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        {viewingDocument.doc.fileData ? "Citizen Uploaded Record" : "Digital Record Copy"}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {viewingDocument.doc.uploaded !== false && viewingDocument.doc.fileName !== "Not Uploaded" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handlePrintDoc(viewingDocument.doc, viewingDocument.app)}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer border border-slate-700"
                      title="Print Document Record"
                    >
                      <Printer className="w-3.5 h-3.5 text-blue-400" />
                      <span className="hidden sm:inline">Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadDoc(viewingDocument.doc, viewingDocument.app)}
                      className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="Download File"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-400" />
                      <span className="hidden sm:inline">Download</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setViewingDocument(null)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all cursor-pointer ml-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Document Switcher Tab Strip */}
            {viewingDocument.app?.documents && viewingDocument.app.documents.length > 1 && (
              <div className="bg-slate-800 px-4 py-2 border-b border-slate-700/80 flex items-center gap-1.5 overflow-x-auto shrink-0 scrollbar-thin">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mr-2 shrink-0">
                  Attached Proofs:
                </span>
                {viewingDocument.app.documents.map((d: any, idx: number) => {
                  const isDNotUploaded = d.uploaded === false || d.fileName === "Not Uploaded";
                  const isActive = (d.key === viewingDocument.doc.key) || (d.name === viewingDocument.doc.name);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setDocZoom(1);
                        setDocRotate(0);
                        setViewingDocument({ doc: d, app: viewingDocument.app });
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                        isActive
                          ? "bg-blue-600 text-white shadow-xs font-bold"
                          : isDNotUploaded
                          ? "bg-slate-800 text-amber-300/90 border border-amber-500/30 hover:bg-slate-700"
                          : "bg-slate-700/60 hover:bg-slate-700 text-slate-300"
                      }`}
                    >
                      {isDNotUploaded ? (
                        <FileX className={`w-3 h-3 ${isActive ? "text-amber-300" : "text-amber-400"}`} />
                      ) : (
                        <FileCheck className={`w-3 h-3 ${isActive ? "text-amber-300" : "text-slate-400"}`} />
                      )}
                      <span>{d.name || d.title || `Doc ${idx + 1}`}</span>
                      {isDNotUploaded && (
                        <span className="text-[9px] px-1 py-0.2 bg-amber-500/20 text-amber-300 rounded font-normal">
                          (Not Uploaded)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Document Content View Area */}
            <div className="p-4 sm:p-6 overflow-y-auto bg-slate-100/90 space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-7 relative overflow-hidden">
                {/* Official Seal / Watermark Background */}
                <div className="absolute right-6 top-6 opacity-5 pointer-events-none text-slate-900">
                  <Shield className="w-48 h-48" />
                </div>

                {/* Verification Badge Header */}
                <div className="flex justify-between items-start border-b-2 border-blue-900 pb-4 mb-5">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">Government of India • Ministry of Food Grain</p>
                    <h2 className="text-lg sm:text-xl font-display font-black text-blue-950 uppercase mt-0.5">
                      {viewingDocument.doc.name || viewingDocument.doc.title || "Official Verification Document"}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 font-medium">Public Distribution System (PDS) Portal • Citizen Application Attachment</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="px-3 py-1 bg-[#14532D] border border-[#166534] text-[#DCFCE7] text-xs font-bold rounded-md inline-flex items-center gap-1.5 shadow-2xs badge-green-contrast">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
                      Authentic & Verified
                    </span>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Ref: {viewingDocument.app.applicationNumber || viewingDocument.app.id}</p>
                  </div>
                </div>

                {/* Dynamic Content based on Document Type */}
                {renderDocumentPreviewContent(viewingDocument.doc, viewingDocument.app)}

                {/* Official Verification Footer */}
                <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap justify-between items-end gap-3 text-xs text-slate-600">
                  <div>
                    <p className="font-bold text-slate-800">Digitally Audited by PDS Directorate</p>
                    <p className="text-[10px] font-mono text-slate-400 mt-0.5">Application Reference: {viewingDocument.app.applicationNumber || viewingDocument.app.id}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Date of Submission: {new Date(viewingDocument.app.appliedAt || Date.now()).toLocaleDateString("en-IN")}</p>
                  </div>
                  <div className="text-right">
                    <div className="px-3 py-1 bg-slate-100 border border-slate-300 rounded text-[9px] font-mono font-semibold text-slate-600 mb-1 inline-block">
                      [ PDS SYSTEM CERTIFIED ]
                    </div>
                    <p className="text-[10px] font-bold text-blue-900 uppercase">Directorate Inspection Complete</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-5 sm:px-6 py-3 border-t border-slate-200 flex justify-between items-center text-xs text-slate-500 shrink-0">
              <p className="truncate">Viewing verified document for <strong>{viewingDocument.app.fullName || viewingDocument.app.name || "Citizen"}</strong> ({viewingDocument.app.district || viewingDocument.app.areaOfficerLocality || "State Zone"})</p>
              <button
                type="button"
                onClick={() => setViewingDocument(null)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg transition-all cursor-pointer text-xs shrink-0"
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Customer Confirmation Modal */}
      {customerToDelete && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto no-print"
          onClick={() => !deletingCustomer && setCustomerToDelete(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-rose-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-800/80 rounded-xl border border-rose-700/60">
                  <AlertTriangle className="w-6 h-6 text-rose-200" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-white">Confirm Customer Deletion</h3>
                  <p className="text-xs text-rose-200 mt-0.5">Permanent Admin Action</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomerToDelete(null)}
                className="text-rose-200 hover:text-white p-1 rounded-lg hover:bg-rose-800/60 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to permanently delete BPL cardholder{" "}
                <strong className="text-slate-900 font-bold">{customerToDelete.name}</strong> ({customerToDelete.bplCardNumber})?
              </p>

              <div className="bg-rose-50/70 border border-rose-200/80 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Cardholder Name:</span>
                  <span className="font-bold text-slate-900">{customerToDelete.name}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">BPL Card Number:</span>
                  <span className="font-mono font-bold text-slate-800 text-[11px]">{customerToDelete.bplCardNumber}</span>
                </div>
                {customerToDelete.phone && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-semibold">Phone:</span>
                    <span className="font-bold text-slate-900">{customerToDelete.phone}</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <span>⚠️ Warning</span>
                </p>
                <p className="text-amber-800">
                  Deleting this cardholder will cancel their ration allocations, drive requests, and remove access for this BPL card. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
              <button
                type="button"
                disabled={deletingCustomer}
                onClick={() => setCustomerToDelete(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCustomer}
                onClick={handleDeleteCustomerConfirm}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                {deletingCustomer ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                Yes, Delete Customer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Officer Confirmation Modal */}
      {officerToDelete && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto no-print"
          onClick={() => !deletingOfficer && setOfficerToDelete(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-rose-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-800/80 rounded-xl border border-rose-700/60">
                  <AlertTriangle className="w-6 h-6 text-rose-200" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-white">Confirm Officer Deletion</h3>
                  <p className="text-xs text-rose-200 mt-0.5">Permanent Admin Action</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOfficerToDelete(null)}
                className="text-rose-200 hover:text-white p-1 rounded-lg hover:bg-rose-800/60 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to permanently delete District Area Officer{" "}
                <strong className="text-slate-900 font-bold">{officerToDelete.name}</strong>?
              </p>

              <div className="bg-rose-50/70 border border-rose-200/80 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Official Name:</span>
                  <span className="font-bold text-slate-900">{officerToDelete.name}</span>
                </div>
                {officerToDelete.email && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-semibold">Official Email:</span>
                    <span className="font-mono font-bold text-slate-800 text-[11px]">{officerToDelete.email}</span>
                  </div>
                )}
                {officerToDelete.locality && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-semibold">Assigned Ward:</span>
                    <span className="font-bold text-slate-900">{officerToDelete.locality}</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <span>⚠️ Warning</span>
                </p>
                <p className="text-amber-800">
                  Deleting this officer will unassign their active BPL cardholders and remove their warehouse access. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
              <button
                type="button"
                disabled={deletingOfficer}
                onClick={() => setOfficerToDelete(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingOfficer}
                onClick={handleDeleteOfficerConfirm}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                {deletingOfficer ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                Yes, Delete Officer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset & Seed Database Confirmation Modal */}
      {showSeedModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto no-print"
          onClick={() => !seedLoading && setShowSeedModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-amber-500 text-slate-950 p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-400/80 rounded-xl border border-amber-600/40">
                  <RefreshCw className="w-6 h-6 text-slate-950" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-slate-950">Reset & Seed System Database</h3>
                  <p className="text-xs text-slate-800 font-medium">Re-seed initial demo records</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSeedModal(false)}
                className="text-slate-800 hover:text-slate-950 p-1 rounded-lg hover:bg-amber-400/60 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-700 leading-relaxed font-medium">
                Are you sure you want to reset and re-seed the system database with original demo files?
              </p>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
                <p className="font-bold">⚠️ Notice:</p>
                <p className="text-amber-800 mt-0.5">
                  This will reload default officers, customers, allotments, and applications data into the local dataset.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
              <button
                type="button"
                disabled={seedLoading}
                onClick={() => setShowSeedModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={seedLoading}
                onClick={handleSeedDatabaseConfirm}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 border border-amber-600/30"
              >
                {seedLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                Yes, Re-seed Database
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
