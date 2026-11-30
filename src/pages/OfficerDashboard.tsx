import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useRealtimeSync, useRealtime } from "../context/RealtimeContext";
import { Customer, RationDistribution, Schedule, FamilyMemberRequest, DriveRequest, Grievance } from "../types";
import NotificationBell, { NotificationItem } from "../components/NotificationBell";
import ThemeToggle from "../components/ThemeToggle";

import { DigitalReceiptModal } from "../components/DigitalReceiptModal";
import { sanitizeDateInput } from "../utils/dateUtils";
import {
  Users,
  Search,
  CheckCircle,
  TrendingDown,
  Calendar,
  AlertTriangle,
  Loader2,
  MapPin,
  Clock,
  Notebook,
  LogOut,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Package,
  Plus,
  Edit,
  X,
  UserCheck,
  CalendarCheck,
  CheckCircle2,
  XCircle,
  MessageSquare,
  QrCode,
  Camera,
  ShieldCheck,
  Download,
  Printer,
  Eye,
  MessageCircle,
  FileText,
  Trash2,
  Send,
  HelpCircle,
  Filter,
  RefreshCw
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

export default function OfficerDashboard() {
  const { user, logout, apiFetch } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const validTabs = ["overview", "customers", "distributions", "godown", "schedules", "drive-requests", "family-requests", "grievances"] as const;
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
  const [customers, setCustomers] = useState<any[]>([]);
  const [distributions, setDistributions] = useState<any[]>([]);
  const [godownStock, setGodownStock] = useState<any>({ rice: 0, wheat: 0, fingerMillet: 0 });
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [familyRequests, setFamilyRequests] = useState<FamilyMemberRequest[]>([]);
  const [driveRequests, setDriveRequests] = useState<DriveRequest[]>([]);
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [activeReceiptModal, setActiveReceiptModal] = useState<any | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Grievance Module States
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);
  const [grievanceFilter, setGrievanceFilter] = useState<"All" | "Pending" | "In Progress" | "Resolved" | "Rejected">("All");
  const [grievanceSearch, setGrievanceSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [newStatus, setNewStatus] = useState<Grievance["status"]>("In Progress");
  const [updatingGrievance, setUpdatingGrievance] = useState(false);

  // Schedule Delete States (Officer Only)
  const [scheduleToDelete, setScheduleToDelete] = useState<Schedule | null>(null);
  const [deletingSchedule, setDeletingSchedule] = useState(false);

  // Drive Request Delete States (Officer Only)
  const [driveRequestToDelete, setDriveRequestToDelete] = useState<DriveRequest | null>(null);
  const [deletingDriveRequest, setDeletingDriveRequest] = useState(false);

  // Drive Request Cancel / Reject States
  const [driveRequestToCancel, setDriveRequestToCancel] = useState<DriveRequest | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancellingDriveRequest, setCancellingDriveRequest] = useState(false);

  // Grievance Delete States (Officer Only)
  const [grievanceToDelete, setGrievanceToDelete] = useState<Grievance | null>(null);
  const [deletingGrievance, setDeletingGrievance] = useState(false);

  // Family Request Delete States (Officer Only)
  const [familyRequestToDelete, setFamilyRequestToDelete] = useState<any | null>(null);
  const [deletingFamilyRequest, setDeletingFamilyRequest] = useState(false);

  // Distribution Delete States (Officer Only)
  const [distributionToDelete, setDistributionToDelete] = useState<any | null>(null);
  const [deletingDistribution, setDeletingDistribution] = useState(false);

  // Notification States with persistent localStorage support per user
  const userKey = user?.id || user?.email || user?.username || "officer";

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

  // Compute Notifications for Officer
  const notifications: NotificationItem[] = useMemo(() => {
    if (clearedNotifications) return [];
    const list: NotificationItem[] = [];

    // Pending Drive Requests
    const pendingDriveReqs = driveRequests.filter((r) => r.status === "Pending");
    if (pendingDriveReqs.length > 0) {
      list.push({
        id: "officer-pending-drives",
        title: `${pendingDriveReqs.length} Drive Attendance Requests ⏳`,
        message: `${pendingDriveReqs.length} cardholders have requested attendance slots for upcoming drives in your sector.`,
        timestamp: "Action Required",
        createdAt: Date.now(),
        type: "warning",
        read: readNotificationIds.includes("officer-pending-drives"),
        targetTab: "drive-requests",
        actionLabel: "Review Drive Requests",
      });
    }

    // Pending Family Requests
    const pendingFamReqs = familyRequests.filter((r) => r.status === "pending");
    if (pendingFamReqs.length > 0) {
      list.push({
        id: "officer-pending-fam",
        title: `${pendingFamReqs.length} Family Addition Requests 👤`,
        message: `${pendingFamReqs.length} cardholders requested family member updates awaiting your verification.`,
        timestamp: "Action Required",
        createdAt: Date.now() - 100,
        type: "info",
        read: readNotificationIds.includes("officer-pending-fam"),
        targetTab: "family-requests",
        actionLabel: "Review Family Requests",
      });
    }

    // Pending Grievance Tickets
    const pendingGrvs = grievances.filter((g) => g.status === "Pending");
    if (pendingGrvs.length > 0) {
      list.push({
        id: "officer-pending-grievances",
        title: `${pendingGrvs.length} Pending Grievance Tickets 📩`,
        message: `${pendingGrvs.length} citizen complaints assigned to your ward require investigation and response.`,
        timestamp: "Grievance Alert",
        createdAt: Date.now() + 100,
        type: "alert",
        read: readNotificationIds.includes("officer-pending-grievances"),
        targetTab: "grievances",
        actionLabel: "Manage Grievances",
      });
    }

    // Low Stock Alerts
    if (godownStock.rice < 2000) {
      list.push({
        id: "stock-rice-low",
        title: "Low Rice Inventory Warning ⚠️",
        message: `Godown rice inventory is down to ${godownStock.rice} kg. Consider initiating stock replenishment.`,
        timestamp: "Stock Alert",
        createdAt: Date.now() - 10000,
        type: "alert",
        read: readNotificationIds.includes("stock-rice-low"),
        targetTab: "godown",
        actionLabel: "View Stock Room",
      });
    }

    if (godownStock.wheat < 1500) {
      list.push({
        id: "stock-wheat-low",
        title: "Low Wheat Inventory Warning ⚠️",
        message: `Godown wheat inventory is down to ${godownStock.wheat} kg.`,
        timestamp: "Stock Alert",
        createdAt: Date.now() - 10000,
        type: "warning",
        read: readNotificationIds.includes("stock-wheat-low"),
        targetTab: "godown",
        actionLabel: "View Stock Room",
      });
    }

    // General System Notification
    list.push({
      id: "officer-sys-ok",
      title: "Biometric Outlet Online 📶",
      message: `District Godown (${user?.locality || "Outlet"}) distribution server is connected and operating normally.`,
      timestamp: "System",
      createdAt: Date.now() - 100000,
      type: "success",
      read: readNotificationIds.includes("officer-sys-ok"),
      targetTab: "distributions",
      actionLabel: "Distribution Desk",
    });

    return list;
  }, [driveRequests, familyRequests, godownStock, readNotificationIds, clearedNotifications, user?.locality]);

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

  // Search & Filter States
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerStatusFilter, setCustomerStatusFilter] = useState("all");
  const [distMonthFilter, setDistMonthFilter] = useState("all");
  const [distYearFilter, setDistYearFilter] = useState("all");
  const [familyReqFilter, setFamilyReqFilter] = useState("all");
  const [driveReqFilter, setDriveReqFilter] = useState("all");

  // New Schedule Form States
  const [schedDate, setSchedDate] = useState("");
  const [schedEndDate, setSchedEndDate] = useState("");
  const [schedStart, setSchedStart] = useState("09:00");
  const [schedEnd, setSchedEnd] = useState("17:00");
  const [schedLocality, setSchedLocality] = useState("");
  const [schedNotes, setSchedNotes] = useState("");

  // Godown Stock Form States
  const [editRice, setEditRice] = useState(0);
  const [editWheat, setEditWheat] = useState(0);
  const [editFingerMillet, setEditFingerMillet] = useState(0);

  // Pagination states
  const [customerPage, setCustomerPage] = useState(1);
  const itemsPerPage = 5;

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

  // Temporary state for adding a family member inside modal
  const [newFamilyName, setNewFamilyName] = useState("");
  const [newFamilyAge, setNewFamilyAge] = useState("");
  const [newFamilyRelation, setNewFamilyRelation] = useState("Spouse");

  // Delete Customer Confirmation Modal State
  const [customerToDelete, setCustomerToDelete] = useState<any | null>(null);
  const [isDeletingCustomer, setIsDeletingCustomer] = useState(false);

  const handleDeleteCustomerConfirm = async () => {
    if (!customerToDelete) return;
    setIsDeletingCustomer(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await apiFetch(`/api/officer/customers/${customerToDelete.id}`, {
        method: "DELETE",
      });
      setSuccessMsg(`Customer "${customerToDelete.name}" (${customerToDelete.bplCardNumber}) has been permanently deleted.`);
      setCustomerToDelete(null);
      await loadOfficerData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to delete customer");
    } finally {
      setIsDeletingCustomer(false);
    }
  };

  // QR Code Verification State
  const [showQrScanModal, setShowQrScanModal] = useState(false);
  const [scannedQrInput, setScannedQrInput] = useState("");
  const [scannedCustomer, setScannedCustomer] = useState<any | null>(null);
  const [scanError, setScanError] = useState("");

  const handleVerifyQrCode = (inputVal?: string) => {
    const raw = (inputVal !== undefined ? inputVal : scannedQrInput).trim();
    setScanError("");
    setScannedCustomer(null);

    if (!raw) {
      setScanError("Please enter or scan a valid Ration Card Number or QR Code payload.");
      return;
    }

    let searchCardNumber = raw;
    let searchCustId = "";

    if (raw.startsWith("{") && raw.endsWith("}")) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.cardNumber) searchCardNumber = parsed.cardNumber;
        if (parsed.customerId) searchCustId = parsed.customerId;
      } catch (e) {}
    }

    const found = customers.find((c) => 
      c.bplCardNumber.toLowerCase() === searchCardNumber.toLowerCase() ||
      (searchCustId && c.id === searchCustId) ||
      c.id === raw ||
      c.phone === raw
    );

    if (!found) {
      setScanError(`No beneficiary found matching "${searchCardNumber}". Please verify card number.`);
      return;
    }

    setScannedCustomer(found);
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

  const handleAddFamilyMember = () => {
    if (!newFamilyName || !newFamilyAge) return;
    setEditCustFamily([
      ...editCustFamily,
      {
        name: newFamilyName,
        age: Number(newFamilyAge),
        relation: newFamilyRelation
      }
    ]);
    setNewFamilyName("");
    setNewFamilyAge("");
  };

  const handleRemoveFamilyMember = (index: number) => {
    setEditCustFamily(editCustFamily.filter((_, i) => i !== index));
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;
    setActionLoading("save-customer");
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const response = await apiFetch(`/api/shared/customer/${editingCustomer.id}`, {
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
      setSuccessMsg("Customer details updated successfully!");
      setEditingCustomer(null);
      await loadOfficerData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update customer details");
    } finally {
      setActionLoading(null);
    }
  };

  // Actions states
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const loadOfficerData = async (isInitial = false) => {
    try {
      if (isInitial) {
        setInitialLoading(true);
      } else {
        setIsRefreshing(true);
      }
      const [custs, dists, stock, scheds, famReqs, driveReqs, grvs] = await Promise.all([
        apiFetch("/api/officer/customers"),
        apiFetch("/api/officer/distribution-list"),
        apiFetch("/api/officer/godown-stock"),
        apiFetch("/api/officer/schedules"),
        apiFetch("/api/officer/family-member-requests").catch(() => []),
        apiFetch("/api/officer/drive-requests").catch(() => []),
        apiFetch("/api/officer/grievances").catch(() => []),
      ]);
      const uniqueCusts = Array.from(
        new Map(
          (custs || []).map((c: any) => [
            (c.bplCardNumber || c.id || "").trim().toLowerCase(),
            c,
          ])
        ).values()
      );
      setCustomers(uniqueCusts);
      setDistributions(dists);
      setGodownStock(stock);
      setSchedules(scheds);
      setFamilyRequests(famReqs);
      setDriveRequests(driveReqs);
      setGrievances(grvs);

      // Prepopulate form stock states
      setEditRice(stock.rice);
      setEditWheat(stock.wheat);
      setEditFingerMillet(stock.fingerMillet || 0);
      
      // Default scheduled locality
      if (user) {
        setSchedLocality((user as any).locality || "");
      }
    } catch (e) {
      console.error("Failed to load officer dashboard data", e);
    } finally {
      if (isInitial) {
        setInitialLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  };

  const handleUpdateGrievanceStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGrievance) return;

    setUpdatingGrievance(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await apiFetch(`/api/officer/grievances/${selectedGrievance.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          officerReply: replyText,
        }),
      });

      setSuccessMsg(res.message || `Grievance #${selectedGrievance.ticketNumber} status updated to ${newStatus}.`);
      setSelectedGrievance(null);
      setReplyText("");
      const updatedGrvs = await apiFetch("/api/officer/grievances").catch(() => []);
      setGrievances(updatedGrvs);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update grievance ticket.");
    } finally {
      setUpdatingGrievance(false);
    }
  };

  const handleUpdateDriveRequestStatus = async (
    requestId: string,
    status: "Pending" | "Confirmed" | "Ration Collected" | "Cancelled" | "Rejected",
    notes?: string
  ) => {
    setActionLoading(`drivereq-${requestId}-${status}`);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await apiFetch(`/api/officer/drive-requests/${requestId}/status`, {
        method: "POST",
        body: JSON.stringify({ status, officerNotes: notes }),
      });
      setSuccessMsg(res.message || `Customer drive attendance request updated to ${status}`);
      await loadOfficerData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update drive request status");
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmCancelDriveRequest = async () => {
    if (!driveRequestToCancel) return;
    setCancellingDriveRequest(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const noteToSend = cancelReason.trim() || "Slot cancelled by Area Officer. Beneficiary can select another slot.";
      const res = await apiFetch(`/api/officer/drive-requests/${driveRequestToCancel.id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: "Cancelled", officerNotes: noteToSend }),
      });
      setSuccessMsg(res.message || "Slot cancelled. Citizen can now re-request an alternate slot.");
      setDriveRequestToCancel(null);
      setCancelReason("");
      await loadOfficerData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to cancel slot request");
    } finally {
      setCancellingDriveRequest(false);
    }
  };

  const handleDeleteDriveRequest = async () => {
    if (!driveRequestToDelete) return;
    setDeletingDriveRequest(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await apiFetch(`/api/officer/drive-requests/${driveRequestToDelete.id}`, {
        method: "DELETE",
      });
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(res.message || "Drive request deleted successfully");
        setDriveRequests((prev) => prev.filter((r) => r.id !== driveRequestToDelete.id));
        setDriveRequestToDelete(null);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to delete drive request");
    } finally {
      setDeletingDriveRequest(false);
    }
  };

  const handleDeleteGrievance = async () => {
    if (!grievanceToDelete) return;
    setDeletingGrievance(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await apiFetch(`/api/officer/grievances/${grievanceToDelete.id}`, {
        method: "DELETE",
      });
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(res.message || "Grievance ticket deleted successfully");
        setGrievances((prev) =>
          prev.filter((g) => g.id !== grievanceToDelete.id && g.ticketNumber !== grievanceToDelete.ticketNumber)
        );
        setGrievanceToDelete(null);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to delete grievance ticket");
    } finally {
      setDeletingGrievance(false);
    }
  };

  const handleDeleteFamilyRequest = async () => {
    if (!familyRequestToDelete) return;
    setDeletingFamilyRequest(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await apiFetch(`/api/officer/family-member-requests/${familyRequestToDelete.id}`, {
        method: "DELETE",
      });
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(res.message || "Family member request deleted successfully");
        setFamilyRequests((prev) => prev.filter((r) => r.id !== familyRequestToDelete.id));
        setFamilyRequestToDelete(null);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to delete family member request");
    } finally {
      setDeletingFamilyRequest(false);
    }
  };

  const handleDeleteDistribution = async () => {
    if (!distributionToDelete) return;
    setDeletingDistribution(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await apiFetch(`/api/officer/distributions/${distributionToDelete.id}`, {
        method: "DELETE",
      });
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(res.message || "Distribution record deleted successfully");
        setDistributions((prev) => prev.filter((d) => d.id !== distributionToDelete.id));
        setDistributionToDelete(null);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to delete distribution record");
    } finally {
      setDeletingDistribution(false);
    }
  };

  const handleApproveFamilyRequest = async (requestId: string) => {
    setActionLoading(`approve-${requestId}`);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await apiFetch(`/api/officer/family-member-requests/${requestId}/approve`, {
        method: "POST",
        body: JSON.stringify({ officerNotes: "Verified & Approved by Area Officer" }),
      });
      setSuccessMsg("Family member request approved and added to cardholder!");
      await loadOfficerData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to approve request.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectFamilyRequest = async (requestId: string, notes: string) => {
    setActionLoading(`reject-${requestId}`);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await apiFetch(`/api/officer/family-member-requests/${requestId}/reject`, {
        method: "POST",
        body: JSON.stringify({ officerNotes: notes || "Rejected after document verification" }),
      });
      setSuccessMsg("Family member request rejected.");
      await loadOfficerData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to reject request.");
    } finally {
      setActionLoading(null);
    }
  };

  const { broadcastLocalChange } = useRealtime();

  useEffect(() => {
    loadOfficerData(true);
  }, []);

  useRealtimeSync(
    ["customers", "officers", "distributions", "schedules", "familyRequests", "driveRequests", "grievances", "bplApplications"],
    () => {
      loadOfficerData(false);
    }
  );

  // Filter Customers
  const filteredCustomers = customers.filter((c) => {
    const sTerm = (customerSearch || "").toLowerCase().trim();
    const matchesSearch = 
      (c.name || "").toLowerCase().includes(sTerm) ||
      (c.bplCardNumber || "").toLowerCase().includes(sTerm) ||
      (c.phone || "").includes(sTerm) ||
      (c.address || "").toLowerCase().includes(sTerm) ||
      (c.village || "").toLowerCase().includes(sTerm);
    
    if (customerStatusFilter === "all") return matchesSearch;
    const isActiveMatch = customerStatusFilter === "active" ? c.isActive : !c.isActive;
    return matchesSearch && isActiveMatch;
  });

  // Pagination for customers
  const totalPages = Math.ceil(filteredCustomers.length / itemsPerPage);
  const paginatedCustomers = filteredCustomers.slice(
    (customerPage - 1) * itemsPerPage,
    customerPage * itemsPerPage
  );

  // Filter Distributions
  const filteredDistributions = sortDistributionsRecentFirst(
    distributions.filter((d) => {
      const matchesMonth = distMonthFilter === "all" || d.month === distMonthFilter;
      const matchesYear = distYearFilter === "all" || d.year.toString() === distYearFilter;
      return matchesMonth && matchesYear;
    })
  );

  // Filter Family Requests
  const filteredFamilyRequests = familyRequests.filter((r) => {
    if (familyReqFilter === "all") return true;
    return r.status === familyReqFilter;
  });

  // Action: Distribute Ration
  const handleDistribute = async (customerId: string, distributionId?: string, month?: string, year?: number) => {
    setActionLoading(customerId);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const response = await apiFetch(`/api/officer/distribute/${customerId}`, {
        method: "POST",
        body: JSON.stringify({ distributionId, month, year }),
      });
      setSuccessMsg(response.message || "Ration successfully registered and distributed");
      // Reload states
      await loadOfficerData();
    } catch (e: any) {
      setErrorMsg(e.message || "Dispensation failed");
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Update Godown Stock
  const handleUpdateStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading("stock");
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const response = await apiFetch("/api/officer/update-stock", {
        method: "PUT",
        body: JSON.stringify({
          rice: editRice,
          wheat: editWheat,
          fingerMillet: editFingerMillet,
        }),
      });
      setSuccessMsg(response.message || "Warehouse stock updated successfully");
      setGodownStock(response.godownStock);
    } catch (e: any) {
      setErrorMsg(e.message || "Stock update failed");
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Add Schedule
  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedDate || !schedStart || !schedEnd || !schedLocality) {
      setErrorMsg("All scheduler fields must be filled!");
      return;
    }
    setActionLoading("schedule");
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const response = await apiFetch("/api/officer/add-schedule", {
        method: "POST",
        body: JSON.stringify({
          scheduledDate: schedDate,
          endDate: schedEndDate || schedDate,
          startTime: schedStart,
          endTime: schedEnd,
          locality: schedLocality,
          notes: schedNotes,
        }),
      });
      setSuccessMsg(response.message || "Drive schedule published successfully");
      // Refresh schedules
      const scheds = await apiFetch("/api/officer/schedules");
      setSchedules(scheds);
      // Reset fields
      setSchedDate("");
      setSchedEndDate("");
      setSchedNotes("");
    } catch (e: any) {
      setErrorMsg(e.message || "Scheduler failure");
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Delete Schedule (Officer Access Only)
  const handleDeleteSchedule = async () => {
    if (!scheduleToDelete) return;
    setDeletingSchedule(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await apiFetch(`/api/officer/schedules/${scheduleToDelete.id}`, {
        method: "DELETE",
      });
      setSuccessMsg(res.message || "Distribution drive schedule deleted successfully");
      const scheds = await apiFetch("/api/officer/schedules");
      setSchedules(scheds);
      setScheduleToDelete(null);
    } catch (e: any) {
      setErrorMsg(e.message || "Failed to delete schedule");
    } finally {
      setDeletingSchedule(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0f172a] flex flex-col justify-center items-center">
        <div className="w-10 h-10 border-4 border-blue-900 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-600 dark:text-[#94a3b8] font-medium font-display">Verifying Officer Authorization...</p>
      </div>
    );
  }

  // Stock capacity references
  const threshold = { rice: 200, wheat: 150, fingerMillet: 100 };

  return (
    <div className="flex h-screen w-full bg-slate-50 dark:bg-[#0f172a] font-sans text-slate-900 dark:text-[#f8fafc] overflow-hidden">
      {/* Left Sidebar */}
      <aside className="w-64 bg-blue-900 text-white flex flex-col border-r border-blue-800 shrink-0 no-print">
        <div className="p-6 border-b border-blue-800 flex items-center space-x-3">
          <div className="w-8 h-8 bg-white rounded flex items-center justify-center font-bold text-blue-900">
            {user?.name?.charAt(0)}
          </div>
          <div>
            <span className="font-bold text-sm tracking-tight block">OFFICER DESK</span>
            <span className="text-[10px] text-blue-300 block">{user?.district}</span>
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
            <Sliders className="w-4 h-4 mr-3 text-amber-300" />
            Dashboard Overview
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
            Customers ({customers.length})
          </button>
          
          <button
            onClick={() => setActiveTab("distributions")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "distributions" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <CheckCircle className="w-4 h-4 mr-3 text-blue-300" />
            Distribution Desk
          </button>

          <button
            onClick={() => setActiveTab("godown")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "godown" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <Package className="w-4 h-4 mr-3 text-blue-300" />
            Godown Stock Room
          </button>

          <button
            onClick={() => setActiveTab("schedules")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "schedules" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <Calendar className="w-4 h-4 mr-3 text-blue-300" />
            Allotment Schedule
          </button>

          <button
            onClick={() => setActiveTab("drive-requests")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "drive-requests" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <CalendarCheck className="w-4 h-4 mr-3 text-blue-300" />
            <span>Drive Requests</span>
          </button>

          <button
            onClick={() => setActiveTab("family-requests")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "family-requests" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <UserCheck className="w-4 h-4 mr-3 text-blue-300" />
            <span>Family Requests</span>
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
            <span>Grievances & Complaints</span>
          </button>


        </nav>

        {/* Footer profile info */}
        <div className="p-4 bg-blue-950 border-t border-blue-800">
          <div className="flex items-center space-x-3 text-xs">
            <div className="w-8 h-8 bg-amber-400 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-blue-950">
              AO
            </div>
            <div>
              <p className="font-semibold text-slate-100 truncate w-32">{user?.name}</p>
              <p className="text-blue-400">Area Officer</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Main Content Panel */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <header className="h-16 bg-white dark:bg-[#0f172a] border-b border-slate-200 dark:border-[#334155] flex items-center justify-between px-6 sm:px-7 shrink-0 no-print transition-colors duration-200">
          <div>
            <h1 className="text-lg font-bold text-slate-800 dark:text-white">Officer Dashboard</h1>
            <p className="text-[10px] text-slate-400 dark:text-[#94a3b8] font-medium">District Godown Site: {user?.locality}</p>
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

          {/* Alert messages feedback */}
          {successMsg && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2.5 text-xs font-medium animate-in slide-in-from-top-2 duration-150">
              <CheckCircle className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
              {successMsg}
            </div>
          )}

          {errorMsg && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-center gap-2.5 text-xs font-medium animate-in slide-in-from-top-2 duration-150">
              <AlertTriangle className="w-4.5 h-4.5 text-red-600 shrink-0" />
              {errorMsg}
            </div>
          )}

          {/* TAB 0: OFFICER LANDING PAGE / OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6 animate-fadeIn">
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <div>
                  <h2 className="text-xl font-bold font-display text-slate-800 flex items-center gap-2">
                    <Sliders className="w-6 h-6 text-blue-900" />
                    Operations Overview
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    District Godown Site & Sector Distribution Operations — <span className="font-bold text-blue-950">{user?.locality || "District Godown"}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={loadOfficerData}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                    Refresh Operations
                  </button>
                </div>
              </div>

              {/* 4 Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Families */}
                <div 
                  onClick={() => setActiveTab("customers")}
                  className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Families</p>
                      <h3 className="text-2xl font-extrabold text-slate-900 mt-1 group-hover:text-blue-900 transition-colors">
                        {customers.length}
                      </h3>
                      <p className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        {customers.filter(c => c.isActive).length} Active Cardholders
                      </p>
                    </div>
                    <div className="p-3 bg-blue-50 text-blue-900 rounded-xl group-hover:scale-110 transition-transform">
                      <Users className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Today's Distributions */}
                <div 
                  onClick={() => setActiveTab("distributions")}
                  className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Distributions</p>
                      <h3 className="text-2xl font-extrabold text-slate-900 mt-1 group-hover:text-blue-900 transition-colors">
                        {distributions.length}
                      </h3>
                      <p className="text-[10px] text-slate-500 font-medium mt-1">
                        Total receipts issued
                      </p>
                    </div>
                    <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl group-hover:scale-110 transition-transform">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Pending Requests */}
                <div 
                  onClick={() => {
                    if (driveRequests.filter(r => r.status === "Pending").length > 0) setActiveTab("drive-requests");
                    else if (familyRequests.filter(r => r.status === "pending").length > 0) setActiveTab("family-requests");
                    else setActiveTab("grievances");
                  }}
                  className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pending Requests</p>
                      <h3 className="text-2xl font-extrabold text-amber-900 mt-1 group-hover:text-amber-700 transition-colors">
                        {driveRequests.filter(r => r.status === "Pending").length +
                          familyRequests.filter(r => r.status === "pending").length +
                          grievances.filter(g => g.status === "Pending").length}
                      </h3>
                      <p className="text-[10px] text-amber-800 font-medium mt-1 truncate max-w-[140px]">
                        {driveRequests.filter(r => r.status === "Pending").length} Drives • {familyRequests.filter(r => r.status === "pending").length} Family • {grievances.filter(g => g.status === "Pending").length} Tickets
                      </p>
                    </div>
                    <div className="p-3 bg-amber-50 text-amber-800 rounded-xl group-hover:scale-110 transition-transform">
                      <Clock className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Available Stock */}
                <div 
                  onClick={() => setActiveTab("godown")}
                  className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Available Stock</p>
                      <h3 className="text-2xl font-extrabold text-slate-900 mt-1 group-hover:text-blue-900 transition-colors">
                        {(godownStock.rice + godownStock.wheat + (godownStock.fingerMillet || 0)).toLocaleString()} <span className="text-xs font-bold text-slate-500">kg</span>
                      </h3>
                      <p className="text-[10px] text-slate-500 font-medium mt-1 truncate max-w-[140px]">
                        Rice: {godownStock.rice}kg | Wheat: {godownStock.wheat}kg
                      </p>
                    </div>
                    <div className="p-3 bg-indigo-50 text-indigo-900 rounded-xl group-hover:scale-110 transition-transform">
                      <Package className="w-5 h-5" />
                    </div>
                  </div>
                </div>
              </div>



              {/* SECTION 2: RECENT ACTIVITIES */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                      <Notebook className="w-5 h-5 text-blue-900" />
                      Recent Activities
                    </h3>
                    <p className="text-xs text-slate-400">
                      Real-time ledger of sector transactions, slot bookings, family updates, and grievance filings.
                    </p>
                  </div>
                </div>

                {/* Combined Recent Activity List */}
                {(() => {
                  const activities: Array<{
                    id: string;
                    title: string;
                    detail: string;
                    time: string;
                    rawTime: number;
                    type: "distribution" | "drive" | "family" | "grievance";
                    tab: "distributions" | "drive-requests" | "family-requests" | "grievances";
                  }> = [];

                  // Recent distributions
                  distributions.forEach((d) => {
                    activities.push({
                      id: `act-dist-${d.id}`,
                      title: `Ration Distributed to ${d.customerName || "Beneficiary"}`,
                      detail: `Card #${d.bplCardNumber} • ${d.riceQty + d.wheatQty + (d.milletQty || 0)} kg Issued (${d.month || "Ration Drive"})`,
                      time: d.distributionDate || "Today",
                      rawTime: d.distributionDate ? new Date(d.distributionDate).getTime() : Date.now(),
                      type: "distribution",
                      tab: "distributions",
                    });
                  });

                  // Recent drive requests
                  driveRequests.forEach((dr) => {
                    activities.push({
                      id: `act-dr-${dr.id}`,
                      title: `Drive Slot Request (${dr.status})`,
                      detail: `${dr.customerName} requested slot for ${dr.preferredDate} (${dr.preferredTimeSlot})`,
                      time: dr.requestedAt ? new Date(dr.requestedAt).toLocaleDateString() : "Recently",
                      rawTime: dr.requestedAt ? new Date(dr.requestedAt).getTime() : Date.now() - 5000,
                      type: "drive",
                      tab: "drive-requests",
                    });
                  });

                  // Recent family requests
                  familyRequests.forEach((fr) => {
                    activities.push({
                      id: `act-fr-${fr.id}`,
                      title: `Family Addition Request (${fr.status})`,
                      detail: `${fr.applicantName} requested adding ${fr.name} (${fr.relation})`,
                      time: fr.requestedAt ? new Date(fr.requestedAt).toLocaleDateString() : "Recently",
                      rawTime: fr.requestedAt ? new Date(fr.requestedAt).getTime() : Date.now() - 10000,
                      type: "family",
                      tab: "family-requests",
                    });
                  });

                  // Recent grievances
                  grievances.forEach((g) => {
                    activities.push({
                      id: `act-grv-${g.id}`,
                      title: `Grievance Ticket #${g.ticketNumber} (${g.status})`,
                      detail: `${g.citizenName} (${g.category}): "${g.message}"`,
                      time: g.createdAt ? new Date(g.createdAt).toLocaleDateString() : "Recently",
                      rawTime: g.createdAt ? new Date(g.createdAt).getTime() : Date.now() - 15000,
                      type: "grievance",
                      tab: "grievances",
                    });
                  });

                  activities.sort((a, b) => b.rawTime - a.rawTime);
                  const topActivities = activities.slice(0, 6);

                  if (topActivities.length === 0) {
                    return (
                      <div className="p-8 text-center text-slate-400 bg-slate-50/50 rounded-xl">
                        <p className="text-xs font-semibold">No Recent System Activity Logged</p>
                      </div>
                    );
                  }

                  return (
                    <div className="divide-y divide-slate-100">
                      {topActivities.map((act) => (
                        <div key={act.id} className="py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors px-2 rounded-xl">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              act.type === "distribution" ? "bg-emerald-50 text-emerald-800" :
                              act.type === "drive" ? "bg-blue-50 text-blue-900" :
                              act.type === "family" ? "bg-indigo-50 text-indigo-900" :
                              "bg-amber-50 text-amber-900"
                            }`}>
                              {act.type === "distribution" && <CheckCircle2 className="w-4 h-4" />}
                              {act.type === "drive" && <CalendarCheck className="w-4 h-4" />}
                              {act.type === "family" && <UserCheck className="w-4 h-4" />}
                              {act.type === "grievance" && <MessageSquare className="w-4 h-4" />}
                            </div>
                            <div>
                              <p className="font-bold text-slate-800 text-xs">{act.title}</p>
                              <p className="text-[11px] text-slate-500 line-clamp-1">{act.detail}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[10px] text-slate-400 font-mono">{act.time}</span>
                            <button
                              onClick={() => setActiveTab(act.tab)}
                              className="px-2.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-all cursor-pointer"
                            >
                              Open Desk
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* TAB 1: CUSTOMER LIST */}
          {activeTab === "customers" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              {/* Filter controls */}
              <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-50/50">
                <div className="w-full sm:max-w-xs relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => { setCustomerSearch(e.target.value); setCustomerPage(1); }}
                    placeholder="Search by Card No, name or mobile..."
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs text-slate-800 bg-white"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                  <button
                    onClick={() => {
                      setScannedQrInput("");
                      setScannedCustomer(null);
                      setScanError("");
                      setShowQrScanModal(true);
                    }}
                    className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg shadow transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                    Scan / Verify QR Code
                  </button>
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider flex items-center gap-1.5 ml-2">
                    <Sliders className="w-3.5 h-3.5" />
                    Status Filter:
                  </span>
                  <select
                    value={customerStatusFilter}
                    onChange={(e) => { setCustomerStatusFilter(e.target.value); setCustomerPage(1); }}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none font-medium"
                  >
                    <option value="all">All Ration Cards</option>
                    <option value="active">Active Only</option>
                    <option value="inactive">Suspended Only</option>
                  </select>
                </div>
              </div>

              {/* Customers Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider bg-slate-50/20">
                      <th className="py-3 px-4">BPL Card Number</th>
                      <th className="py-3 px-4">Head of Household</th>
                      <th className="py-3 px-4">Contact Phone</th>
                      <th className="py-3 px-4">Assigned Address</th>
                      <th className="py-3 px-4 text-center">Family Size</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {paginatedCustomers.length > 0 ? (
                      paginatedCustomers.map((customer) => (
                        <tr key={customer.id}>
                          <td className="py-4 px-4 font-mono font-bold text-slate-900">{customer.bplCardNumber}</td>
                          <td className="py-4 px-4 text-slate-800 font-semibold">{customer.name}</td>
                          <td className="py-4 px-4 text-slate-500">{customer.phone}</td>
                          <td className="py-4 px-4 text-slate-600 max-w-xs truncate">{customer.address}</td>
                          <td className="py-4 px-4 text-center text-slate-800 font-bold">{customer.familyMembers?.length || 0}</td>
                          <td className="py-4 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              customer.isActive 
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
                                : "bg-red-50 text-red-800 border border-red-200"
                            }`}>
                              {customer.isActive ? "Active" : "Suspended"}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleEditCustomerClick(customer)}
                                className="px-2.5 py-1 text-[10px] font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer transition-all inline-flex items-center gap-1"
                              >
                                <Edit className="w-3 h-3" />
                                Edit
                              </button>
                              <button
                                onClick={() => setCustomerToDelete(customer)}
                                className="px-2.5 py-1 text-[10px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer transition-all inline-flex items-center gap-1"
                                title="Delete Citizen Record"
                              >
                                <Trash2 className="w-3 h-3" />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">No customer records matching search criteria.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Section */}
              {totalPages > 1 && (
                <div className="p-4 border-t border-slate-100 flex justify-between items-center text-xs bg-slate-50/20">
                  <p className="text-slate-400 font-medium">Showing page {customerPage} of {totalPages}</p>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={customerPage === 1}
                      onClick={() => setCustomerPage((prev) => prev - 1)}
                      className="p-1 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      disabled={customerPage === totalPages}
                      onClick={() => setCustomerPage((prev) => prev + 1)}
                      className="p-1 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DISTRIBUTION DESK */}
          {activeTab === "distributions" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-50/50">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base">Ration Distribution Desk</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Register, review, and confirm grain disbursement</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => {
                      setScannedQrInput("");
                      setScannedCustomer(null);
                      setScanError("");
                      setShowQrScanModal(true);
                    }}
                    className="px-3.5 py-1.5 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-lg shadow transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-amber-400" />
                    Scan QR to Distribute
                  </button>
                  <select
                    value={distMonthFilter}
                    onChange={(e) => setDistMonthFilter(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none font-medium"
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
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none font-medium"
                  >
                    <option value="all">All Years</option>
                    <option value="2026">2026</option>
                  </select>
                </div>
              </div>

              {/* Distribution list */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider bg-slate-50/20">
                      <th className="py-3 px-4">Cycle</th>
                      <th className="py-3 px-4">Ration Card</th>
                      <th className="py-3 px-4">Recipient</th>
                      <th className="py-3 px-4">Calculated Items</th>
                      <th className="py-3 px-4">Date Disbursed</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredDistributions.map((dist) => (
                      <tr key={dist.id}>
                        <td className="py-4 px-4 text-slate-900 font-semibold whitespace-nowrap">{dist.month} {dist.year}</td>
                        <td className="py-4 px-4 font-mono font-bold text-slate-500">{dist.bplCardNumber}</td>
                        <td className="py-4 px-4 text-slate-800 font-semibold">{dist.customerName}</td>
                        <td className="py-4 px-4 text-slate-600 font-semibold">
                          Rice: {dist.items.rice}kg, Wheat: {dist.items.wheat}kg, Finger Millet: {dist.items.fingerMillet || 0}kg
                        </td>
                        <td className="py-4 px-4">
                          {dist.distributedDate ? new Date(dist.distributedDate).toLocaleDateString("en-IN") : "-"}
                        </td>
                        <td className="py-4 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            dist.status === "distributed" 
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}>
                            {dist.status}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-3.5">
                            {dist.status === "pending" ? (
                              <span className="text-[10px] text-amber-600 font-bold uppercase flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-amber-500" />
                                Pending
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                                Complete
                              </span>
                            )}
                            <button
                              onClick={() => setDistributionToDelete(dist)}
                              className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-150 rounded-lg hover:text-rose-700 cursor-pointer transition-all"
                              title="Delete Distribution Record"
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
            </div>
          )}

          {/* TAB 3: GODOWN STOCK */}
          {activeTab === "godown" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Stocks panel */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base">Warehouse Stock Inventory</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Godown metrics and capacity levels</p>
                </div>

                <div className="space-y-6">
                  {/* Rice */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>Fine Grain Rice</span>
                      <span className={godownStock.rice < threshold.rice ? "text-red-600" : "text-emerald-600"}>
                        {godownStock.rice} kg remaining
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${godownStock.rice < threshold.rice ? "bg-red-500 animate-pulse" : "bg-emerald-500"}`}
                        style={{ width: `${Math.min(100, (godownStock.rice / 1500) * 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Wheat */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>Whole Wheat Flour</span>
                      <span className={godownStock.wheat < threshold.wheat ? "text-red-600" : "text-emerald-600"}>
                        {godownStock.wheat} kg remaining
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${godownStock.wheat < threshold.wheat ? "bg-red-500 animate-pulse" : "bg-emerald-500"}`}
                        style={{ width: `${Math.min(100, (godownStock.wheat / 1000) * 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Finger Millet */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>Finger Millet (Ragi)</span>
                      <span className={godownStock.fingerMillet < threshold.fingerMillet ? "text-red-600" : "text-emerald-600"}>
                        {godownStock.fingerMillet} kg remaining
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${godownStock.fingerMillet < threshold.fingerMillet ? "bg-red-500 animate-pulse" : "bg-emerald-500"}`}
                        style={{ width: `${Math.min(100, (godownStock.fingerMillet / 800) * 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Shortage Warnings */}
                  {(godownStock.rice < threshold.rice || godownStock.wheat < threshold.wheat || godownStock.fingerMillet < threshold.fingerMillet) && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-2.5 text-xs">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Urgent Low Stock warning</p>
                        <p className="mt-0.5 text-red-600 leading-relaxed">
                          One or more food grains are currently below critical thresholds. Please submit a dispatch request to the center godown to restore allocations.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Update form */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base">Modify Warehouse Inventory</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Submit fresh dispatch records to update stock</p>
                </div>

                <form onSubmit={handleUpdateStock} className="mt-6 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Rice (kg)</label>
                      <input
                        type="number"
                        value={editRice}
                        onChange={(e) => setEditRice(Number(e.target.value))}
                        required
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-semibold text-slate-850"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Wheat (kg)</label>
                      <input
                        type="number"
                        value={editWheat}
                        onChange={(e) => setEditWheat(Number(e.target.value))}
                        required
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-semibold text-slate-850"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Finger Millet (kg)</label>
                      <input
                        type="number"
                        value={editFingerMillet}
                        onChange={(e) => setEditFingerMillet(Number(e.target.value))}
                        required
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-semibold text-slate-850"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={actionLoading === "stock"}
                    className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-lg font-bold flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
                  >
                    {actionLoading === "stock" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      <>
                        <Package className="w-4 h-4" />
                        Save Stock Changes
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: SCHEDULES */}
          {activeTab === "schedules" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Form to add */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm lg:col-span-1 h-fit">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base flex items-center gap-2">
                    <Calendar className="w-4.5 h-4.5 text-blue-950" />
                    New Allotment Drive
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Publish a active scheduling window for local cardholders</p>
                </div>

                <form onSubmit={handleAddSchedule} className="mt-6 space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Start Date *</label>
                      <input
                        type="date"
                        min="2020-01-01"
                        max="2099-12-31"
                        value={schedDate}
                        onChange={(e) => {
                          const cleanDate = sanitizeDateInput(e.target.value);
                          setSchedDate(cleanDate);
                          if (!schedEndDate) setSchedEndDate(cleanDate);
                        }}
                        required
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">End Date *</label>
                      <input
                        type="date"
                        min={schedDate || "2020-01-01"}
                        max="2099-12-31"
                        value={schedEndDate}
                        onChange={(e) => setSchedEndDate(sanitizeDateInput(e.target.value))}
                        required
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Start Time</label>
                      <input
                        type="time"
                        value={schedStart}
                        onChange={(e) => setSchedStart(e.target.value)}
                        required
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">End Time</label>
                      <input
                        type="time"
                        value={schedEnd}
                        onChange={(e) => setSchedEnd(e.target.value)}
                        required
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                      <span>Distribution Outlet Location</span>
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">Fixed to Officer Locality</span>
                    </label>
                    <input
                      type="text"
                      value={schedLocality || (user as any)?.locality || ""}
                      readOnly
                      disabled
                      placeholder="e.g. Counter Hall A"
                      required
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100/80 text-slate-700 cursor-not-allowed text-xs font-semibold select-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Beneficiary Instructions</label>
                    <textarea
                      value={schedNotes}
                      onChange={(e) => setSchedNotes(e.target.value)}
                      rows={3}
                      placeholder="Special instructions for verification..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs font-medium"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={actionLoading === "schedule"}
                    className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-lg font-bold flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    {actionLoading === "schedule" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        Publish Allotment Drive
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* View published drives (Active & Completed) */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm lg:col-span-2 space-y-6 h-fit">
                {/* ACTIVE DRIVES SECTION */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-display font-bold text-slate-800 text-base flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        Active Distribution Drives
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">Currently open for cardholder registration & allotment pick-up</p>
                    </div>
                    <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-bold">
                      {schedules.filter((s) => s.status === "Active").length} Active
                    </span>
                  </div>

                  {schedules.filter((s) => s.status === "Active").length === 0 ? (
                    <div className="p-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                      No active allotment drives running currently. Use the form to publish a new drive.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {schedules.filter((s) => s.status === "Active").map((sched) => (
                        <div key={sched.id} className="border border-emerald-200/80 rounded-2xl p-4 bg-emerald-50/20 space-y-3 relative overflow-hidden shadow-xs">
                          <div className="flex justify-between items-center pb-2 border-b border-emerald-100 text-xs">
                            <span className="font-bold text-blue-900 uppercase tracking-wider">{sched.month} {sched.year}</span>
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-0.5 bg-emerald-500 text-white rounded-full text-[9px] font-extrabold uppercase tracking-wide">
                                🟢 ACTIVE DRIVE
                              </span>
                              <button
                                onClick={() => setScheduleToDelete(sched)}
                                title="Delete Allotment Drive (Officer Access)"
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-100/60 rounded-md transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-bold"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Delete</span>
                              </button>
                            </div>
                          </div>

                          <div className="space-y-2 text-xs">
                            <div className="flex items-center gap-2 text-slate-700">
                              <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                              <p className="font-semibold text-slate-850">
                                {new Date(sched.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                {" — "}
                                {new Date(sched.endDate || sched.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 text-slate-700">
                              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                              <p className="font-medium text-slate-850">{sched.startTime} - {sched.endTime}</p>
                            </div>
                            <div className="flex items-center gap-2 text-slate-700">
                              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                              <p className="font-medium text-slate-600 truncate">{sched.locality}</p>
                            </div>
                          </div>

                          {sched.notes && (
                            <p className="p-2 bg-white border border-emerald-100 rounded-lg text-[10px] text-slate-600 font-medium leading-relaxed">
                              Note: {sched.notes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* COMPLETED DRIVES SECTION (READ-ONLY REFERENCE) */}
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-display font-bold text-slate-700 text-base flex items-center gap-2">
                        <CheckCircle2 className="w-4.5 h-4.5 text-slate-500" />
                        Completed Drives (Read-Only Reference)
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">Allotted end date passed. Closed for participation/registration.</p>
                    </div>
                    <span className="px-3 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-xs font-bold">
                      {schedules.filter((s) => s.status === "Completed").length} Completed
                    </span>
                  </div>

                  {schedules.filter((s) => s.status === "Completed").length === 0 ? (
                    <div className="p-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                      No completed drives logged yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {schedules.filter((s) => s.status === "Completed").map((sched) => (
                        <div key={sched.id} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/80 space-y-3 relative overflow-hidden opacity-90">
                          <div className="flex justify-between items-center pb-2 border-b border-slate-200 text-xs">
                            <span className="font-bold text-slate-600 uppercase tracking-wider">{sched.month} {sched.year}</span>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded-full text-[9px] font-bold uppercase tracking-wider">
                                🔒 COMPLETED (READ-ONLY)
                              </span>
                              <button
                                onClick={() => setScheduleToDelete(sched)}
                                title="Delete Allotment Drive (Officer Access)"
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-100/60 rounded-md transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-bold"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Delete</span>
                              </button>
                            </div>
                          </div>

                          <div className="space-y-2 text-xs">
                            <div className="flex items-center gap-2 text-slate-600">
                              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                              <p className="font-medium text-slate-700">
                                {new Date(sched.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                {" — "}
                                {new Date(sched.endDate || sched.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 text-slate-500">
                              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                              <p className="font-medium text-slate-500">{sched.startTime} - {sched.endTime}</p>
                            </div>
                            <div className="flex items-center gap-2 text-slate-500">
                              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                              <p className="font-medium text-slate-500 truncate">{sched.locality}</p>
                            </div>
                          </div>

                          <div className="p-2 bg-slate-100 rounded-lg text-[10px] text-slate-500 font-normal leading-relaxed">
                            🔒 <strong>Drive Ended:</strong> Allotted end date reached. Automatically marked as Completed and locked in read-only state for audit.
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* TAB 4.5: DRIVE ATTENDANCE REQUESTS */}
          {activeTab === "drive-requests" && (
            <div className="space-y-6">
              {/* Header & Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-lg flex items-center gap-2">
                    <CalendarCheck className="w-5 h-5 text-blue-900" />
                    Customer Drive Attendance & Slot Requests
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review customer attendance requests for active drives and update their status (Pending → Confirmed → Ration Collected).
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">Filter Status:</span>
                  <select
                    value={driveReqFilter}
                    onChange={(e) => setDriveReqFilter(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 bg-slate-50 focus:bg-white cursor-pointer"
                  >
                    <option value="all">All Requests ({driveRequests.length})</option>
                    <option value="Pending">Pending ({driveRequests.filter(r => r.status === "Pending").length})</option>
                    <option value="Confirmed">Confirmed ({driveRequests.filter(r => r.status === "Confirmed").length})</option>
                    <option value="Ration Collected">Ration Collected ({driveRequests.filter(r => r.status === "Ration Collected").length})</option>
                    <option value="Cancelled">Cancelled ({driveRequests.filter(r => r.status === "Cancelled").length})</option>
                  </select>
                </div>
              </div>

              {/* Stats overview */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Requests</p>
                    <p className="text-xl font-bold text-slate-900">{driveRequests.length}</p>
                  </div>
                  <CalendarCheck className="w-8 h-8 text-blue-500 opacity-20" />
                </div>
                <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-200/80 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Pending Action</p>
                    <p className="text-xl font-bold text-amber-900">{driveRequests.filter(r => r.status === "Pending").length}</p>
                  </div>
                  <Clock className="w-8 h-8 text-amber-600 opacity-40" />
                </div>
                <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200/80 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-blue-800 uppercase tracking-wider">Confirmed Slots</p>
                    <p className="text-xl font-bold text-blue-900">{driveRequests.filter(r => r.status === "Confirmed").length}</p>
                  </div>
                  <CheckCircle2 className="w-8 h-8 text-blue-600 opacity-40" />
                </div>
                <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200/80 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Ration Collected</p>
                    <p className="text-xl font-bold text-emerald-900">{driveRequests.filter(r => r.status === "Ration Collected").length}</p>
                  </div>
                  <CheckCircle className="w-8 h-8 text-emerald-600 opacity-40" />
                </div>
              </div>

              {/* Requests List */}
              {driveRequests.filter(r => driveReqFilter === "all" || r.status === driveReqFilter).length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  No drive attendance requests match the selected filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {driveRequests
                    .filter(r => driveReqFilter === "all" || r.status === driveReqFilter)
                    .map((req) => (
                      <div key={req.id} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4 flex flex-col justify-between">
                        <div className="space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-bold text-slate-900 text-sm">{req.customerName}</h4>
                              <p className="text-xs font-mono font-bold text-blue-900">BPL Card: {req.bplCardNumber}</p>
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                                req.status === "Pending"
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : req.status === "Confirmed"
                                  ? "bg-blue-50 text-blue-900 border-blue-300"
                                  : req.status === "Ration Collected"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {req.status === "Pending" && "⏳ Pending"}
                              {req.status === "Confirmed" && "✅ Confirmed"}
                              {req.status === "Ration Collected" && "🎉 Ration Collected"}
                              {req.status === "Cancelled" && "❌ Cancelled"}
                            </span>
                          </div>

                          <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1 text-xs">
                            <p className="text-slate-700">
                              📅 <strong>Drive Allotment:</strong> {req.scheduleMonth} {req.scheduleYear}
                            </p>
                            <p className="text-slate-700">
                              ⏰ <strong>Requested Visit Date:</strong> <span className="font-bold text-slate-900">{req.preferredDate}</span>
                            </p>
                            <p className="text-slate-700">
                              🕒 <strong>Time Slot:</strong> <span className="font-medium text-slate-800">{req.preferredTimeSlot}</span>
                            </p>
                            <p className="text-[10px] text-slate-400">
                              Submitted: {new Date(req.requestedAt).toLocaleString("en-IN")}
                            </p>
                          </div>

                          {req.officerNotes && (
                            <p className="text-[11px] text-slate-600 italic bg-amber-50/50 p-2 border border-amber-100 rounded-lg">
                              Note: {req.officerNotes.replace(/[\s\.]*Carry original BPL card\.?/gi, "").trim()}
                            </p>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 justify-end">
                          {req.status === "Pending" && (
                            <>
                              <button
                                onClick={() => handleUpdateDriveRequestStatus(req.id, "Confirmed", "Slot confirmed by Area Officer")}
                                disabled={actionLoading === `drivereq-${req.id}-Confirmed`}
                                className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                              >
                                {actionLoading === `drivereq-${req.id}-Confirmed` ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-300" />
                                    Confirm Slot
                                  </>
                                )}
                              </button>
                              <button
                                onClick={() => handleUpdateDriveRequestStatus(req.id, "Ration Collected", "Ration handed over & verified at outlet")}
                                disabled={actionLoading === `drivereq-${req.id}-Ration Collected`}
                                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                              >
                                {actionLoading === `drivereq-${req.id}-Ration Collected` ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <>
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    Mark Ration Collected
                                  </>
                                )}
                              </button>
                            </>
                          )}

                          {req.status === "Confirmed" && (
                            <button
                              onClick={() => handleUpdateDriveRequestStatus(req.id, "Ration Collected", "Ration handed over & verified at outlet")}
                              disabled={actionLoading === `drivereq-${req.id}-Ration Collected`}
                              className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-all shadow-xs disabled:opacity-50"
                            >
                              {actionLoading === `drivereq-${req.id}-Ration Collected` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <>
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  Mark Ration Collected & Dispatched
                                </>
                              )}
                            </button>
                          )}

                          {req.status !== "Cancelled" && req.status !== "Rejected" && req.status !== "Ration Collected" && (
                            <button
                              onClick={() => {
                                setDriveRequestToCancel(req);
                                setCancelReason("");
                              }}
                              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all"
                            >
                              <X className="w-3.5 h-3.5 text-amber-700" />
                              Cancel / Reject Slot
                            </button>
                          )}

                          {(req.status === "Cancelled" || req.status === "Rejected") && (
                            <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                              Cancelled (Citizen can re-book slot)
                            </span>
                          )}

                          {req.status === "Ration Collected" && (
                            <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-200">
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                              Fulfillment Complete & Receipt Generated
                            </span>
                          )}

                          <button
                            onClick={() => setDriveRequestToDelete(req)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-all"
                            title="Delete Drive Request (Officer Access Only)"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                            Delete Request
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: FAMILY MEMBER REQUESTS */}
          {activeTab === "family-requests" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-lg flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-blue-900" />
                    Family Member Addition Requests
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review and verify family member requests submitted by cardholders in your jurisdiction.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">Filter Status:</span>
                  <select
                    value={familyReqFilter}
                    onChange={(e) => setFamilyReqFilter(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 bg-slate-50 focus:bg-white cursor-pointer"
                  >
                    <option value="all">All Requests ({familyRequests.length})</option>
                    <option value="pending">Pending ({familyRequests.filter(r => r.status === "pending").length})</option>
                    <option value="approved">Approved ({familyRequests.filter(r => r.status === "approved").length})</option>
                    <option value="rejected">Rejected ({familyRequests.filter(r => r.status === "rejected").length})</option>
                  </select>
                </div>
              </div>

              {filteredFamilyRequests.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredFamilyRequests.map((req) => (
                    <div key={req.id} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Cardholder Customer</p>
                            <h4 className="font-bold text-slate-900 text-sm">{req.customerName}</h4>
                            <p className="text-[11px] text-blue-900 font-mono font-semibold">BPL: {req.bplCardNumber}</p>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            req.status === "approved"
                              ? "bg-green-100 text-green-800 border border-green-200"
                              : req.status === "rejected"
                              ? "bg-red-100 text-red-800 border border-red-200"
                              : "bg-amber-100 text-amber-800 border border-amber-200"
                          }`}>
                            {req.status}
                          </span>
                        </div>

                        <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">New Member Details</p>
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-bold text-slate-900">{req.member.name}</span>
                            <span className="text-slate-600 font-medium">{req.member.age} yrs • {req.member.relation}</span>
                          </div>
                          {req.member.aadhaarNumber && (
                            <p className="text-[11px] text-slate-500 font-mono">Aadhaar: {req.member.aadhaarNumber}</p>
                          )}
                          {req.reason && (
                            <p className="text-[11px] text-slate-700 italic mt-1">Reason: "{req.reason}"</p>
                          )}
                        </div>

                        {req.officerNotes && (
                          <p className="text-[11px] text-amber-900 font-medium bg-amber-50 p-2 rounded-lg border border-amber-100">
                            Officer Remark: {req.officerNotes.replace(/[\s\.]*Carry original BPL card\.?/gi, "").trim()}
                          </p>
                        )}

                        <p className="text-[10px] text-slate-400">Requested on: {new Date(req.requestedAt).toLocaleString("en-IN")}</p>
                      </div>

                      <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div>
                          <button
                            onClick={() => setFamilyRequestToDelete(req)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-all"
                            title="Delete Request (Officer Access Only)"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                            Delete Request
                          </button>
                        </div>

                        {req.status === "pending" && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                const note = prompt("Enter rejection reason (optional):");
                                if (note !== null) {
                                  handleRejectFamilyRequest(req.id, note);
                                }
                              }}
                              disabled={actionLoading !== null}
                              className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-bold text-xs cursor-pointer transition-all"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => handleApproveFamilyRequest(req.id)}
                              disabled={actionLoading !== null}
                              className="px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold text-xs shadow-xs cursor-pointer transition-all flex items-center gap-1"
                            >
                              {actionLoading === `approve-${req.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle className="w-3.5 h-3.5" />
                              )}
                              Approve & Add Member
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white p-12 rounded-2xl border border-slate-100 text-center space-y-2">
                  <UserCheck className="w-10 h-10 text-slate-300 mx-auto" />
                  <h4 className="font-bold text-slate-700 text-sm">No Family Member Requests Found</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    There are currently no family member addition requests matching the selected filter.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* GRIEVANCES & COMPLAINTS TAB MODULE */}
          {activeTab === "grievances" && (
            <div className="space-y-6">
              {/* Top Header Card */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-display font-bold text-slate-900 flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-blue-900" />
                    Ward Grievance Redressal Center
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Review, investigate, and resolve complaints submitted directly by citizens in your designated area.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={loadOfficerData}
                    className="px-3 py-2 text-slate-600 hover:bg-slate-100 rounded-xl transition-all border border-slate-200 cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                    title="Refresh Grievances"
                  >
                    <RefreshCw className="w-4 h-4 text-slate-500" />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Filter stats */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Complaints</span>
                  <span className="text-2xl font-black text-slate-900 mt-1 block">{grievances.length}</span>
                </div>
                <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200/70 shadow-sm">
                  <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">Pending Investigation</span>
                  <span className="text-2xl font-black text-amber-900 mt-1 block">{grievances.filter(g => g.status === "Pending").length}</span>
                </div>
                <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-200/70 shadow-sm">
                  <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">In Progress</span>
                  <span className="text-2xl font-black text-blue-900 mt-1 block">{grievances.filter(g => g.status === "In Progress").length}</span>
                </div>
                <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200/70 shadow-sm">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">Resolved Tickets</span>
                  <span className="text-2xl font-black text-emerald-900 mt-1 block">{grievances.filter(g => g.status === "Resolved").length}</span>
                </div>
              </div>

              {/* Filters & Search */}
              <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-3 md:space-y-0 md:flex md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 text-xs">
                  {(["All", "Pending", "In Progress", "Resolved", "Rejected"] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setGrievanceFilter(st)}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer ${
                        grievanceFilter === st
                          ? "bg-blue-900 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {st} ({st === "All" ? grievances.length : grievances.filter(g => g.status === st).length})
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[240px]">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search ticket #, citizen, card..."
                    value={grievanceSearch}
                    onChange={(e) => setGrievanceSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/10 font-medium"
                  />
                </div>
              </div>

              {/* Grievances List */}
              {(() => {
                const filtered = grievances.filter((g) => {
                  if (grievanceFilter !== "All" && g.status !== grievanceFilter) return false;
                  if (grievanceSearch) {
                    const q = grievanceSearch.toLowerCase();
                    return (
                      g.ticketNumber.toLowerCase().includes(q) ||
                      g.citizenName.toLowerCase().includes(q) ||
                      g.rationCardNo.toLowerCase().includes(q) ||
                      g.category.toLowerCase().includes(q) ||
                      g.message.toLowerCase().includes(q)
                    );
                  }
                  return true;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="bg-white p-12 rounded-2xl border border-slate-100 text-center space-y-2">
                      <HelpCircle className="w-10 h-10 text-slate-300 mx-auto" />
                      <h4 className="font-bold text-slate-700 text-sm">No Grievances Found</h4>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        No complaint tickets match the selected filter status or search term.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 gap-4">
                    {filtered.map((grv) => (
                      <div key={grv.id} className="bg-white rounded-2xl border border-slate-150 p-5 shadow-sm space-y-4 hover:border-slate-300 transition-all">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                          <div className="flex items-center gap-3">
                            <span className="badge-grievance-id">
                              #{grv.ticketNumber}
                            </span>
                            <div>
                              <h4 className="font-bold text-slate-900 text-sm">{grv.citizenName}</h4>
                              <p className="text-xs text-slate-500">
                                Ration Card: <span className="font-mono font-semibold text-slate-700">{grv.rationCardNo}</span> • Locality: {grv.locality}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-extrabold px-3 py-1 rounded-full border ${
                              grv.status === "Pending" ? "bg-amber-50 text-amber-800 border-amber-200" :
                              grv.status === "In Progress" ? "bg-blue-50 text-blue-800 border-blue-200" :
                              grv.status === "Resolved" ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                              "bg-rose-50 text-rose-800 border-rose-200"
                            }`}>
                              {grv.status}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {new Date(grv.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-slate-600 uppercase tracking-wider text-[10px] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              Category: {grv.category}
                            </span>
                            {grv.phone && (
                              <span className="text-slate-500 text-[11px]">
                                Phone: <a href={`tel:${grv.phone}`} className="font-bold text-blue-900 hover:underline">{grv.phone}</a>
                              </span>
                            )}
                            <span className="text-slate-500 text-[11px]">
                              Email: <span className="font-medium text-slate-700">{grv.email}</span>
                            </span>
                          </div>

                          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-700 leading-relaxed">
                            <p className="font-semibold text-slate-900 mb-1">Citizen Complaint Details:</p>
                            "{grv.message}"
                          </div>

                          {grv.officerReply && (
                            <div className="p-3 bg-blue-50/80 rounded-xl border border-blue-100 text-xs text-blue-900 space-y-1">
                              <p className="font-bold text-blue-900 flex items-center gap-1.5">
                                <Send className="w-3.5 h-3.5 text-blue-700" />
                                Official Officer Response / Resolution Notes:
                              </p>
                              <p className="text-slate-700 font-medium">{grv.officerReply}</p>
                            </div>
                          )}
                        </div>

                        <div className="pt-2 flex items-center justify-end gap-2">
                          <button
                            onClick={() => setGrievanceToDelete(grv)}
                            className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                            title="Delete Grievance Ticket (Officer Access Only)"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                            <span>Delete Ticket</span>
                          </button>
                          <button
                            onClick={() => {
                              setSelectedGrievance(grv);
                              setNewStatus(grv.status);
                              setReplyText(grv.officerReply || "");
                            }}
                            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                            <span>Update Status & Reply</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}



        </div>
      </main>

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
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    pattern="^\d{10}$"
                    placeholder="e.g. 9876543210"
                    value={editCustPhone}
                    onChange={(e) => setEditCustPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none bg-slate-50 text-slate-800 font-mono font-semibold"
                  />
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
                
                {/* Family member list */}
                {editCustFamily.length > 0 ? (
                  <div className="space-y-2 max-h-36 overflow-y-auto mb-3 pr-1">
                    {editCustFamily.map((member, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-lg">
                        <div>
                          <span className="font-semibold text-slate-800">{member.name}</span>
                          <span className="text-[10px] text-slate-400 ml-2">({member.relation}, Age: {member.age})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFamilyMember(idx)}
                          className="text-red-500 hover:text-red-700 text-[10px] font-bold uppercase transition-all cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400 text-[10px] italic mb-3">No other family members registered under this household card.</p>
                )}

                {/* Add member inputs */}
                <div className="grid grid-cols-3 gap-2 items-end bg-slate-50/50 p-2.5 rounded-xl border border-slate-100">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Member Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Maya"
                      value={newFamilyName}
                      onChange={(e) => setNewFamilyName(e.target.value)}
                      className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white focus:outline-none text-slate-850"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Age</label>
                    <input
                      type="number"
                      placeholder="e.g. 12"
                      value={newFamilyAge}
                      onChange={(e) => setNewFamilyAge(e.target.value)}
                      className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white focus:outline-none text-slate-850"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Relation</label>
                    <select
                      value={newFamilyRelation}
                      onChange={(e) => setNewFamilyRelation(e.target.value)}
                      className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white focus:outline-none text-slate-850"
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Brother">Brother</option>
                      <option value="Sister">Sister</option>
                    </select>
                  </div>
                  <div className="col-span-3 mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleAddFamilyMember}
                      className="px-3 py-1 bg-blue-900 text-white rounded text-[10px] font-bold cursor-pointer hover:bg-blue-800 transition-all"
                    >
                      + Add Member
                    </button>
                  </div>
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
                  disabled={actionLoading !== null}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center"
                >
                  {actionLoading === "save-customer" ? (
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
      {/* QR Code Beneficiary Scanner & Verification Modal */}
      {showQrScanModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-900 flex items-center justify-center">
                  <QrCode className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">QR Code Smart Card Verification</h3>
                  <p className="text-xs text-slate-500">Scan or select a beneficiary's Digital Ration Card QR code</p>
                </div>
              </div>
              <button 
                onClick={() => setShowQrScanModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Input & Quick Select Bar */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <label className="text-xs font-bold text-slate-700 block">
                Quick Select Cardholder OR Scan/Paste QR Payload:
              </label>

              {/* Quick Select Dropdown */}
              <select
                onChange={(e) => {
                  if (e.target.value) {
                    setScannedQrInput(e.target.value);
                    handleVerifyQrCode(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              >
                <option value="">-- Choose Registered Beneficiary to Verify --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.bplCardNumber}>
                    {c.bplCardNumber} - {c.name} ({c.address?.split(",")[0] || "Cardholder"})
                  </option>
                ))}
              </select>

              {/* Manual Input or QR Text Paste */}
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  placeholder="Paste QR payload or enter Card Number e.g. RC2026001234..."
                  value={scannedQrInput}
                  onChange={(e) => setScannedQrInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleVerifyQrCode()}
                  className="flex-1 px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
                <button
                  type="button"
                  onClick={() => handleVerifyQrCode()}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-sm"
                >
                  Verify QR
                </button>
              </div>

              {scanError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                  {scanError}
                </div>
              )}
            </div>

            {/* Verified Beneficiary Card Result */}
            {scannedCustomer ? (
              <div className="space-y-4 animate-in fade-in duration-200">
                {/* Status Badge */}
                <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                  scannedCustomer.isActive 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900" 
                    : "bg-red-50 border-red-200 text-red-900"
                }`}>
                  <div className="flex items-center gap-2.5">
                    {scannedCustomer.isActive ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-600" />
                    )}
                    <div>
                      <span className="font-extrabold text-xs uppercase tracking-wider block">
                        {scannedCustomer.isActive ? "Authentic BPL Card Verified ✅" : "Card Suspended / Inactive ❌"}
                      </span>
                      <span className="text-[11px] opacity-80">
                        Matches official food security registry
                      </span>
                    </div>
                  </div>
                  <span className="badge-reference-id text-sm font-black px-3 py-1">
                    {scannedCustomer.bplCardNumber}
                  </span>
                </div>

                {/* Main Cardholder Info */}
                <div className="bg-slate-900 text-white p-5 rounded-2xl space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-amber-400 font-bold text-[10px] uppercase tracking-wider block">Head of Household</span>
                      <h4 className="text-lg font-extrabold text-white">{scannedCustomer.name}</h4>
                      <p className="text-xs text-slate-300 mt-0.5">{scannedCustomer.address}</p>
                    </div>
                    <span className="bg-blue-800 text-blue-200 px-3 py-1 rounded-full text-xs font-bold border border-blue-700">
                      {scannedCustomer.familyMembers?.length || 1} Members
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800 text-xs">
                    <div>
                      <span className="text-slate-400 text-[10px] block">Contact Mobile</span>
                      <span className="font-mono font-bold text-white">{scannedCustomer.phone}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">Aadhaar Status</span>
                      <span className="font-mono font-bold text-emerald-400">Verified</span>
                    </div>
                  </div>
                </div>

                {/* Quota Breakdown */}
                <div className="bg-blue-50/60 border border-blue-100 p-4 rounded-2xl space-y-2">
                  <span className="text-xs font-extrabold text-blue-900 uppercase tracking-wider block">
                    Calculated Monthly Grain Allocation ({scannedCustomer.familyMembers?.length || 1} Persons)
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-center pt-1">
                    <div className="bg-white p-2.5 rounded-xl border border-blue-100 shadow-sm">
                      <span className="text-[10px] font-bold text-slate-500 block">RICE</span>
                      <span className="text-lg font-black text-blue-900">{((scannedCustomer.rationAllotment?.rice || 5) * (scannedCustomer.familyMembers?.length || 1))} KG</span>
                    </div>
                    <div className="bg-white p-2.5 rounded-xl border border-blue-100 shadow-sm">
                      <span className="text-[10px] font-bold text-slate-500 block">WHEAT</span>
                      <span className="text-lg font-black text-blue-900">{((scannedCustomer.rationAllotment?.wheat || 3) * (scannedCustomer.familyMembers?.length || 1))} KG</span>
                    </div>
                    <div className="bg-white p-2.5 rounded-xl border border-blue-100 shadow-sm">
                      <span className="text-[10px] font-bold text-slate-500 block">RAGI / MILLET</span>
                      <span className="text-lg font-black text-blue-900">{((scannedCustomer.rationAllotment?.fingerMillet || 4) * (scannedCustomer.familyMembers?.length || 1))} KG</span>
                    </div>
                  </div>
                </div>

                {/* Direct Action Button */}
                <div className="pt-2 flex gap-3">
                  <button
                    onClick={() => setShowQrScanModal(false)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    onClick={async () => {
                      await handleDistribute(scannedCustomer.id);
                      setShowQrScanModal(false);
                    }}
                    disabled={!scannedCustomer.isActive || actionLoading === scannedCustomer.id}
                    className="flex-2 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading === scannedCustomer.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Complete Grain Distribution
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400 space-y-2">
                <QrCode className="w-12 h-12 mx-auto text-slate-300" />
                <p className="text-xs font-semibold text-slate-500">Select or paste a Digital Ration Smart Card QR code above to verify authenticity instantly.</p>
              </div>
            )}
          </div>
        </div>
      )}



      {/* DELETE CUSTOMER CONFIRMATION MODAL */}
      {customerToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 border-b border-slate-100 pb-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">Confirm Account Deletion</h3>
                <p className="text-xs text-slate-500">Action cannot be undone</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete the citizen account for <strong className="text-slate-900 font-bold">{customerToDelete.name}</strong>?
            </p>

            <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1.5 border border-slate-200/80">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">BPL Card Number:</span>
                <span className="font-mono font-bold text-slate-800">{customerToDelete.bplCardNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Contact Phone:</span>
                <span className="font-bold text-slate-800">{customerToDelete.phone || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Address / Village:</span>
                <span className="font-medium text-slate-700 max-w-[200px] truncate">{customerToDelete.address || customerToDelete.village || "N/A"}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeletingCustomer}
                onClick={() => setCustomerToDelete(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingCustomer}
                onClick={handleDeleteCustomerConfirm}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-xl shadow-xs transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeletingCustomer ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete Permanently
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UPDATE GRIEVANCE STATUS MODAL */}
      {selectedGrievance && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-blue-900 text-white p-5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-amber-300" />
                <div>
                  <h3 className="font-display font-bold text-sm flex items-center gap-2">
                    <span>Grievance Ticket</span>
                    <span className="badge-grievance-id">#{selectedGrievance.ticketNumber}</span>
                  </h3>
                  <p className="text-[10px] text-blue-200 mt-0.5">Citizen: {selectedGrievance.citizenName} ({selectedGrievance.locality})</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedGrievance(null)}
                className="p-1 hover:bg-white/10 text-white rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateGrievanceStatus} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="font-bold text-slate-500 uppercase text-[10px]">Complaint Overview</span>
                <p className="text-slate-800 font-medium">"{selectedGrievance.message}"</p>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 uppercase text-[10px]">Update Ticket Status *</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 bg-slate-50 focus:outline-none"
                >
                  <option value="Pending">Pending Investigation</option>
                  <option value="In Progress">In Progress (Under Review)</option>
                  <option value="Resolved">Resolved (Action Completed)</option>
                  <option value="Rejected">Rejected / Invalid</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 uppercase text-[10px]">Official Response / Resolution Notes *</label>
                <textarea
                  required
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Provide official resolution details, instructions for the citizen, or investigation summary..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/10"
                ></textarea>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedGrievance(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingGrievance}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {updatingGrievance ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 text-amber-300" />
                      Submit Resolution
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIGITAL RECEIPT MODAL OVERLAY */}
      {activeReceiptModal && (
        <DigitalReceiptModal
          receipt={activeReceiptModal}
          onClose={() => setActiveReceiptModal(null)}
        />
      )}

      {/* CONFIRM DELETE SCHEDULE MODAL OVERLAY (OFFICER ACCESS ONLY) */}
      {scheduleToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-5">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-full shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete Distribution Drive</h3>
                <p className="text-xs text-slate-500">
                  Are you sure you want to delete the distribution drive schedule for{" "}
                  <span className="font-bold text-slate-800">{scheduleToDelete.locality}</span> ({scheduleToDelete.month} {scheduleToDelete.year})?
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                Officer Authorization Warning
              </p>
              <p className="text-[11px] text-rose-700/90 leading-relaxed">
                This action is permanent and can only be executed by authorized Officers. The drive schedule will be deleted immediately.
              </p>
            </div>

            <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setScheduleToDelete(null)}
                disabled={deletingSchedule}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteSchedule}
                disabled={deletingSchedule}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                {deletingSchedule ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Confirm Delete Drive
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL / REJECT DRIVE REQUEST MODAL (OFFICER ACCESS) */}
      {driveRequestToCancel && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-5">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-amber-100 text-amber-700 rounded-full shrink-0">
                <X className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Cancel / Reject Drive Slot</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Cancel the reserved visit slot for{" "}
                  <span className="font-bold text-slate-800">{driveRequestToCancel.customerName}</span> on{" "}
                  <span className="font-semibold text-slate-800">{driveRequestToCancel.preferredDate} ({driveRequestToCancel.preferredTimeSlot})</span>.
                </p>
              </div>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-blue-950">
                <CheckCircle className="w-4 h-4 text-blue-600 shrink-0" />
                Citizen Re-booking Enabled
              </p>
              <p className="text-[11px] text-blue-800/90 leading-relaxed">
                Cancelling this request will notify the citizen and immediately enable them to pick another available date and time slot from their dashboard.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Reason / Note for Citizen (Optional)
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {[
                  "Slot full on chosen date, please select another day",
                  "Outlet timing rescheduled",
                  "Stock shortage for chosen time, please select another slot",
                ].map((reasonText) => (
                  <button
                    key={reasonText}
                    type="button"
                    onClick={() => setCancelReason(reasonText)}
                    className="text-[10px] px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-all cursor-pointer font-medium"
                  >
                    + {reasonText.slice(0, 30)}...
                  </button>
                ))}
              </div>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Slot capacity reached on this date. Please choose another date."
                rows={3}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>

            <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => {
                  setDriveRequestToCancel(null);
                  setCancelReason("");
                }}
                disabled={cancellingDriveRequest}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Go Back
              </button>
              <button
                onClick={handleConfirmCancelDriveRequest}
                disabled={cancellingDriveRequest}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                {cancellingDriveRequest ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Cancelling Slot...
                  </>
                ) : (
                  <>
                    <X className="w-3.5 h-3.5" />
                    Confirm Cancellation
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE DRIVE REQUEST MODAL OVERLAY (OFFICER ACCESS ONLY) */}
      {driveRequestToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-5">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-full shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete Drive Request</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Are you sure you want to delete the drive request for{" "}
                  <span className="font-bold text-slate-800">{driveRequestToDelete.customerName}</span> (BPL Card: <span className="font-mono text-slate-800 font-semibold">{driveRequestToDelete.bplCardNumber}</span>) for{" "}
                  <span className="font-semibold text-slate-800">{driveRequestToDelete.scheduleMonth} {driveRequestToDelete.scheduleYear}</span>?
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                Officer Authorization Warning
              </p>
              <p className="text-[11px] text-rose-700/90 leading-relaxed">
                This operation is permanent and restricted strictly to Area Officers. The drive appointment will be deleted immediately from the system.
              </p>
            </div>

            <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDriveRequestToDelete(null)}
                disabled={deletingDriveRequest}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteDriveRequest}
                disabled={deletingDriveRequest}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                {deletingDriveRequest ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Confirm Delete Request
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE GRIEVANCE MODAL OVERLAY (OFFICER ACCESS ONLY) */}
      {grievanceToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-5">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-full shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete Grievance Ticket</h3>
                <p className="text-xs text-slate-500 leading-relaxed flex items-center flex-wrap gap-1">
                  <span>Are you sure you want to delete grievance ticket</span>
                  <span className="badge-grievance-id">#{grievanceToDelete.ticketNumber}</span>
                  <span>submitted by <strong className="text-slate-800">{grievanceToDelete.citizenName}</strong>?</span>
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                Officer Authorization Warning
              </p>
              <p className="text-[11px] text-rose-700/90 leading-relaxed">
                This operation is permanent and restricted strictly to Area Officers. The grievance ticket and its history will be removed from the system.
              </p>
            </div>

            <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setGrievanceToDelete(null)}
                disabled={deletingGrievance}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteGrievance}
                disabled={deletingGrievance}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                {deletingGrievance ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Confirm Delete Ticket
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE FAMILY MEMBER REQUEST MODAL OVERLAY (OFFICER ACCESS ONLY) */}
      {familyRequestToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-5">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-full shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete Family Request</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Are you sure you want to delete the family member addition request for{" "}
                  <span className="font-bold text-slate-800">{familyRequestToDelete.member.name}</span> (Daughter/Son/Spouse of <span className="font-bold text-slate-800">{familyRequestToDelete.customerName}</span>, BPL: <span className="font-mono text-slate-800 font-semibold">{familyRequestToDelete.bplCardNumber}</span>)?
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                Officer Authorization Warning
              </p>
              <p className="text-[11px] text-rose-700/90 leading-relaxed">
                This operation is permanent and restricted strictly to Area Officers. The family member addition request will be deleted immediately from the system.
              </p>
            </div>

            <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setFamilyRequestToDelete(null)}
                disabled={deletingFamilyRequest}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteFamilyRequest}
                disabled={deletingFamilyRequest}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                {deletingFamilyRequest ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Confirm Delete Request
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE DISTRIBUTION RECORD MODAL OVERLAY (OFFICER ACCESS ONLY) */}
      {distributionToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-5">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-full shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete Distribution Record</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Are you sure you want to delete the distribution record for{" "}
                  <strong className="text-slate-800 font-bold">{distributionToDelete.customerName}</strong> (BPL Card: <span className="font-mono text-slate-800 font-semibold">{distributionToDelete.bplCardNumber}</span>) for the cycle <strong className="text-slate-800">{distributionToDelete.month} {distributionToDelete.year}</strong>?
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                Officer Authorization Warning
              </p>
              <p className="text-[11px] text-rose-700/90 leading-relaxed">
                This operation is permanent and restricted strictly to Area Officers. The distribution receipt and history will be deleted immediately from the system.
              </p>
            </div>

            <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDistributionToDelete(null)}
                disabled={deletingDistribution}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteDistribution}
                disabled={deletingDistribution}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                {deletingDistribution ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Confirm Delete Record
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
