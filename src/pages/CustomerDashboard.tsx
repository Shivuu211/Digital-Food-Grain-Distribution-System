import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { calculateAgeFromDob, sanitizeDateInput, formatReceiptGenerationTime, formatReceiptDisbursementDate } from "../utils/dateUtils";
import { useAuth } from "../context/AuthContext";
import { useRealtimeSync, useRealtime } from "../context/RealtimeContext";
import { Customer, RationDistribution, Schedule, FamilyMemberRequest, DriveRequest, Grievance } from "../types";
import NotificationBell, { NotificationItem } from "../components/NotificationBell";
import DigitalRationCard from "../components/DigitalRationCard";
import ThemeToggle from "../components/ThemeToggle";
import ragiImage from "../finger_millet.jpg";

import { DigitalReceiptModal } from "../components/DigitalReceiptModal";
import { downloadElementAsPDF } from "../utils/pdfGenerator";
import { 
  User, 
  MapPin, 
  UserCheck, 
  Package, 
  Calendar, 
  History, 
  FileText, 
  LogOut, 
  TrendingUp,
  FileCheck,
  AlertTriangle,
  Flame,
  Milestone,
  CheckCircle2,
  Hourglass,
  Clock,
  Printer,
  Download,
  X,
  Edit2,
  Save,
  Plus,
  Trash2,
  Check,
  Mail,
  Phone,
  Send,
  Loader2,
  CheckCircle,
  CalendarCheck,
  BadgeCheck,
  Sparkles,
  MessageCircle,
  Shield,
  ShieldCheck,
  MessageSquare,
  RefreshCw,
  HelpCircle,
  XCircle,
  RotateCcw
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

export default function CustomerDashboard() {
  const { user, logout, apiFetch } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const validTabs = ["card", "stock", "history", "schedule", "grievances"] as const;
  const initialTab = validTabs.includes(urlTab as any) ? (urlTab as typeof validTabs[number]) : "card";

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

  const [profile, setProfile] = useState<any>(null);
  const [history, setHistory] = useState<RationDistribution[]>([]);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [allSchedules, setAllSchedules] = useState<Schedule[]>([]);
  const [warehouse, setWarehouse] = useState<any>(null);
  const [familyRequests, setFamilyRequests] = useState<FamilyMemberRequest[]>([]);
  const [driveRequests, setDriveRequests] = useState<DriveRequest[]>([]);
  const [customerGrievances, setCustomerGrievances] = useState<Grievance[]>([]);
  const [activeReceiptModal, setActiveReceiptModal] = useState<any | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);

  // Customer Grievance submission states
  const [newGrvCategory, setNewGrvCategory] = useState("General Grievance");
  const [newGrvMessage, setNewGrvMessage] = useState("");
  const [submittingGrv, setSubmittingGrv] = useState(false);
  const [grvSuccessMsg, setGrvSuccessMsg] = useState("");
  const [grvErrorMsg, setGrvErrorMsg] = useState("");
  const [grievanceToDelete, setGrievanceToDelete] = useState<Grievance | null>(null);
  const [deletingGrv, setDeletingGrv] = useState(false);

  // Distribution Delete States (Customer Dashboard)
  const [distributionToDelete, setDistributionToDelete] = useState<any | null>(null);
  const [deletingDistribution, setDeletingDistribution] = useState(false);

  // Notification States with persistent localStorage support per user
  const userKey = user?.id || user?.email || user?.username || "customer";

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

  // Compute Notifications
  const notifications: NotificationItem[] = useMemo(() => {
    if (clearedNotifications) return [];
    const list: NotificationItem[] = [];

    // Drive Requests Notifications
    driveRequests.forEach((req) => {
      if (req.status === "Confirmed") {
        list.push({
          id: `dreq-conf-${req.id}`,
          title: "Drive Slot Confirmed! 🎉",
          message: `Your visit for ${req.scheduleMonth} Drive on ${req.preferredDate} (${req.preferredTimeSlot}) has been confirmed by your Area Officer.`,
          timestamp: "Recently",
          createdAt: req.updatedAt || req.requestedAt,
          type: "success",
          read: readNotificationIds.includes(`dreq-conf-${req.id}`),
          targetTab: "schedule",
          actionLabel: "View Schedule",
        });
      } else if (req.status === "Ration Collected") {
        list.push({
          id: `dreq-col-${req.id}`,
          title: "Ration Collected ✅",
          message: `Ration distribution for ${req.scheduleMonth} ${req.scheduleYear} recorded. Receipt generated.`,
          timestamp: "Recently",
          createdAt: req.updatedAt || req.requestedAt,
          type: "success",
          read: readNotificationIds.includes(`dreq-col-${req.id}`),
          targetTab: "history",
          actionLabel: "View History",
        });
      } else if (req.status === "Pending") {
        list.push({
          id: `dreq-pend-${req.id}`,
          title: "Drive Request Submitted ⏳",
          message: `Request for ${req.preferredDate} (${req.preferredTimeSlot}) is submitted to Area Officer.`,
          timestamp: "Today",
          createdAt: req.requestedAt,
          type: "info",
          read: readNotificationIds.includes(`dreq-pend-${req.id}`),
          targetTab: "schedule",
          actionLabel: "Check Status",
        });
      } else if (req.status === "Cancelled" || req.status === "Rejected") {
        list.push({
          id: `dreq-canc-${req.id}`,
          title: "Drive Slot Request Cancelled ⚠️",
          message: req.officerNotes
            ? `Your request for ${req.preferredDate} was cancelled: ${req.officerNotes.replace(/[\s\.]*Carry original BPL card\.?/gi, "").trim()}. You can now select another slot and re-submit.`
            : `Your request for ${req.preferredDate} was cancelled by the Area Officer. You can now select another slot and re-submit.`,
          timestamp: "Recently",
          createdAt: req.updatedAt || req.requestedAt,
          type: "warning",
          read: readNotificationIds.includes(`dreq-canc-${req.id}`),
          targetTab: "schedule",
          actionLabel: "Choose New Slot",
        });
      }
    });

    // Family Member Requests
    familyRequests.forEach((freq) => {
      if (freq.status === "approved") {
        list.push({
          id: `freq-app-${freq.id}`,
          title: "Family Member Approved ✨",
          message: `Addition of ${freq.name} (${freq.relation}) to your BPL Card was approved!`,
          timestamp: "Recently",
          createdAt: freq.reviewedAt || freq.requestedAt,
          type: "success",
          read: readNotificationIds.includes(`freq-app-${freq.id}`),
          targetTab: "card",
          actionLabel: "View Card",
        });
      } else if (freq.status === "rejected") {
        list.push({
          id: `freq-rej-${freq.id}`,
          title: "Family Request Rejected ❌",
          message: `Request for ${freq.name} was rejected. ${freq.officerNotes ? `Note: ${freq.officerNotes}` : ""}`,
          timestamp: "Recently",
          createdAt: freq.reviewedAt || freq.requestedAt,
          type: "alert",
          read: readNotificationIds.includes(`freq-rej-${freq.id}`),
          targetTab: "card",
          actionLabel: "View Details",
        });
      }
    });

    // Active Schedule Notice - ONLY for user's allocated area
    const activeDrives = (allSchedules.length > 0 ? allSchedules : (schedule ? [schedule] : []))
      .filter((s) => s.status === "Active");

    activeDrives.forEach((s) => {
      const userOfficerId = profile?.areaOfficerId;

      // Officer ID matching if specified
      if (s.areaOfficerId && userOfficerId && s.areaOfficerId !== userOfficerId) {
        return;
      }

      list.push({
        id: `sched-active-${s.id}`,
        title: "Ration Distribution Drive Active 🌾",
        message: `${s.month} ${s.year} drive is active for ${s.locality} until ${s.endDate || s.scheduledDate}.`,
        timestamp: "Active",
        createdAt: s.scheduledDate,
        type: "info",
        read: readNotificationIds.includes(`sched-active-${s.id}`),
        targetTab: "schedule",
        actionLabel: "Register Slot",
      });
    });

    // Grievance Status Updates & Alerts
    customerGrievances.forEach((grv) => {
      if (grv.status === "In Progress" || grv.status === "Resolved" || grv.status === "Rejected") {
        list.push({
          id: `grv-update-${grv.id}-${grv.status}`,
          title: `Grievance Ticket #${grv.ticketNumber} ${grv.status} 📩`,
          message: `Category: ${grv.category}. ${grv.officerReply ? `Officer Note: ${grv.officerReply}` : `Status updated to ${grv.status}.`}`,
          timestamp: "Updated",
          createdAt: grv.updatedAt || grv.createdAt,
          type: grv.status === "Resolved" ? "success" : grv.status === "Rejected" ? "alert" : "info",
          read: readNotificationIds.includes(`grv-update-${grv.id}-${grv.status}`),
          targetTab: "grievances",
          actionLabel: "View Grievance",
        });
      } else if (grv.status === "Pending") {
        list.push({
          id: `grv-pending-${grv.id}`,
          title: `Grievance Ticket Registered 📩`,
          message: `Ticket #${grv.ticketNumber} (${grv.category}) submitted to Area Officer.`,
          timestamp: "Pending",
          createdAt: grv.createdAt,
          type: "info",
          read: readNotificationIds.includes(`grv-pending-${grv.id}`),
          targetTab: "grievances",
          actionLabel: "View Ticket",
        });
      }
    });

    return list;
  }, [driveRequests, familyRequests, customerGrievances, schedule, allSchedules, profile, readNotificationIds, clearedNotifications]);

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

  // Drive Attendance Form States
  const [bplApp, setBplApp] = useState<any | null>(null);
  const [driveReqDate, setDriveReqDate] = useState("");
  const [driveReqSlot, setDriveReqSlot] = useState("");
  const [driveReqSubmitting, setDriveReqSubmitting] = useState(false);
  const [driveReqSuccess, setDriveReqSuccess] = useState("");
  const [driveReqError, setDriveReqError] = useState("");

  // Request Modal State
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [reqName, setReqName] = useState("");
  const [reqDob, setReqDob] = useState("");
  const [reqAge, setReqAge] = useState("");
  const [reqRelation, setReqRelation] = useState("Spouse");
  const [reqAadhaar, setReqAadhaar] = useState("");
  const [reqReason, setReqReason] = useState("");
  const [reqLoading, setReqLoading] = useState(false);
  const [reqError, setReqError] = useState("");
  const [reqSuccess, setReqSuccess] = useState("");

  // Edit Profile form states
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAadhaar, setEditAadhaar] = useState("");
  const [editDob, setEditDob] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editDistrict, setEditDistrict] = useState("");
  const [editTaluk, setEditTaluk] = useState("");
  const [editVillage, setEditVillage] = useState("");
  const [editPinCode, setEditPinCode] = useState("");
  const [editFamilyHead, setEditFamilyHead] = useState("");
  const [editFamilyMembers, setEditFamilyMembers] = useState<any[]>([]);

  // Direct Edit Family Member Modal State
  const [editingFamilyIndex, setEditingFamilyIndex] = useState<number | null>(null);
  const [editFamilyName, setEditFamilyName] = useState("");
  const [editFamilyDob, setEditFamilyDob] = useState("");
  const [editFamilyAge, setEditFamilyAge] = useState<number | string>("");
  const [editFamilyRelation, setEditFamilyRelation] = useState("Spouse");
  const [familyEditLoading, setFamilyEditLoading] = useState(false);
  const [familyEditError, setFamilyEditError] = useState("");
  const [familyEditSuccess, setFamilyEditSuccess] = useState("");

  const handleOpenEditFamilyMember = (index: number, member: { name: string; age: number; relation: string }) => {
    setEditingFamilyIndex(index);
    setEditFamilyName(member.name);
    setEditFamilyAge(member.age);
    setEditFamilyRelation(member.relation || "Spouse");
    setFamilyEditError("");
    setFamilyEditSuccess("");
  };

  const handleSaveFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingFamilyIndex === null) return;

    if (!editFamilyName.trim() || editFamilyName.trim().length < 2) {
      setFamilyEditError("Member name must be at least 2 characters");
      return;
    }
    if (!/^[a-zA-Z\s.']{2,50}$/.test(editFamilyName.trim())) {
      setFamilyEditError("Member name must contain only letters and spaces");
      return;
    }
    const ageNum = Number(editFamilyAge);
    if (isNaN(ageNum) || ageNum <= 0 || ageNum > 120) {
      setFamilyEditError("Valid age between 1 and 120 is required");
      return;
    }
    if (!editFamilyRelation.trim()) {
      setFamilyEditError("Relation is required");
      return;
    }

    try {
      setFamilyEditLoading(true);
      setFamilyEditError("");

      const data = await apiFetch(`/api/customer/family-members/${editingFamilyIndex}`, {
        method: "PUT",
        body: JSON.stringify({
          name: editFamilyName.trim(),
          age: ageNum,
          relation: editFamilyRelation.trim(),
        }),
      });

      if (profile && data.familyMembers) {
        setProfile({
          ...profile,
          familyMembers: data.familyMembers,
        });
      }

      setFamilyEditSuccess("Family member updated successfully!");
      setTimeout(() => {
        setEditingFamilyIndex(null);
        setFamilyEditSuccess("");
      }, 1000);
    } catch (err: any) {
      setFamilyEditError(err.message || "Failed to update family member");
    } finally {
      setFamilyEditLoading(false);
    }
  };

  const [saveLoading, setSaveLoading] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditName(profile.name || "");
      setEditPhone(profile.phone || "");
      setEditEmail(profile.email || "");
      setEditAadhaar(profile.aadhaarNumber || "");
      setEditDob(profile.dob || "");
      setEditGender(profile.gender || "");
      setEditAddress(profile.address || "");
      setEditDistrict(profile.district || "");
      setEditTaluk(profile.taluk || "");
      setEditVillage(profile.village || "");
      setEditPinCode(profile.pinCode || "");
      setEditFamilyHead(profile.familyHeadName || "");
      setEditFamilyMembers(profile.familyMembers ? [...profile.familyMembers] : []);
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);
    setSaveError("");
    setSaveSuccess(false);

    // Validations
    if (editName.trim().length < 2) {
      setSaveError("Name must be at least 2 characters long.");
      setSaveLoading(false);
      return;
    }
    if (editPhone.trim().length !== 10 || !/^\d+$/.test(editPhone)) {
      setSaveError("Mobile number must be exactly 10 digits.");
      setSaveLoading(false);
      return;
    }
    if (editAadhaar.trim().length !== 12 || !/^\d+$/.test(editAadhaar)) {
      setSaveError("Aadhaar number must be exactly 12 digits.");
      setSaveLoading(false);
      return;
    }
    if (editPinCode.trim() && (editPinCode.trim().length !== 6 || !/^\d+$/.test(editPinCode))) {
      setSaveError("PIN code must be exactly 6 digits.");
      setSaveLoading(false);
      return;
    }

    try {
      const updatedData = await apiFetch("/api/customer/profile/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: editName,
          phone: editPhone,
          email: editEmail,
          aadhaarNumber: editAadhaar,
          dob: editDob,
          gender: editGender,
          address: editAddress,
          district: editDistrict,
          taluk: editTaluk,
          village: editVillage,
          pinCode: editPinCode,
          familyHeadName: editFamilyHead,
          familyMembers: editFamilyMembers,
        }),
      });

      setProfile(updatedData);
      setSaveSuccess(true);
      setIsEditing(false);
    } catch (err: any) {
      setSaveError(err.message || "Failed to update profile.");
    } finally {
      setSaveLoading(false);
    }
  };

  const { broadcastLocalChange } = useRealtime();

  const loadDashboardData = async (isInitial = false) => {
    try {
      if (isInitial) {
        setInitialLoading(true);
      } else {
        setIsRefreshing(true);
      }
      const [profileData, historyData, scheduleData, allSchedulesData, warehouseData, familyReqsData, driveReqsData, bplAppData, grvsData] = await Promise.all([
        apiFetch("/api/customer/profile"),
        apiFetch("/api/customer/ration-history"),
        apiFetch("/api/customer/next-schedule"),
        apiFetch("/api/customer/all-schedules").catch(() => []),
        apiFetch("/api/customer/warehouse-availability"),
        apiFetch("/api/customer/family-member-requests").catch(() => []),
        apiFetch("/api/customer/drive-requests").catch(() => []),
        apiFetch("/api/customer/bpl-application").catch(() => null),
        apiFetch("/api/customer/grievances").catch(() => []),
      ]);
      setProfile(profileData);
      setHistory(sortDistributionsRecentFirst(historyData || []));
      setSchedule(scheduleData);
      setBplApp(bplAppData);
      // Do not pre-fill preferred visit date so citizens must explicitly select it
      setDriveReqDate("");
      setAllSchedules(allSchedulesData);
      setWarehouse(warehouseData);
      setFamilyRequests(familyReqsData);
      setDriveRequests(driveReqsData);
      setCustomerGrievances(grvsData);
    } catch (e: any) {
      console.error("Failed to load customer dashboard details", e);
      if (
        e?.message?.includes("Customer profile not found") ||
        e?.message?.includes("Customer not found") ||
        e?.message?.includes("Session expired")
      ) {
        alert("Your customer account has been removed or is no longer active. Redirecting to home.");
        logout();
      }
    } finally {
      if (isInitial) {
        setInitialLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  };

  useEffect(() => {
    loadDashboardData(true);
  }, []);

  useRealtimeSync(
    ["customers", "distributions", "schedules", "familyRequests", "driveRequests", "grievances", "bplApplications"],
    (event) => {
      if (event.entity === "customers" && event.action === "DELETE") {
        if (profile && (profile.id === event.id || profile.bplCardNumber === event.id)) {
          alert("Your customer account has been removed. You will be redirected to the home page.");
          logout();
          return;
        }
      }
      loadDashboardData(false);
    }
  );

  const handleRequestDriveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSched = (schedule && schedule.status === "Active") ? schedule : allSchedules.find((s) => s.status === "Active") || schedule;
    if (!targetSched || !targetSched.id) return;

    if (!driveReqDate) {
      setDriveReqError("Please select your preferred visit date within the drive schedule.");
      return;
    }

    if (!driveReqSlot) {
      setDriveReqError("Please select your preferred timeslot.");
      return;
    }

    try {
      setDriveReqSubmitting(true);
      setDriveReqError("");
      setDriveReqSuccess("");
      const res = await apiFetch("/api/customer/drive-request", {
        method: "POST",
        body: JSON.stringify({
          scheduleId: targetSched.id,
          preferredDate: driveReqDate,
          preferredTimeSlot: driveReqSlot,
        }),
      });
      setDriveReqSuccess(res.message || "Your request has been submitted successfully! You can attend the drive on your allotted date and timings.");
      // Refresh drive requests
      const updated = await apiFetch("/api/customer/drive-requests");
      setDriveRequests(updated);
    } catch (err: any) {
      setDriveReqError(err.message || "Failed to submit drive attendance request");
    } finally {
      setDriveReqSubmitting(false);
    }
  };

  const handleCancelCustomerDriveRequest = async (requestId: string) => {
    try {
      setDriveReqSubmitting(true);
      setDriveReqError("");
      setDriveReqSuccess("");
      const res = await apiFetch(`/api/customer/drive-request/${requestId}`, {
        method: "DELETE",
      });
      setDriveReqSuccess(res.message || "Request withdrawn successfully. You can now select a new slot and submit a request.");
      const updated = await apiFetch("/api/customer/drive-requests");
      setDriveRequests(updated);
    } catch (err: any) {
      setDriveReqError(err.message || "Failed to withdraw drive request");
    } finally {
      setDriveReqSubmitting(false);
    }
  };

  const handleSendFamilyRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqLoading(true);
    setReqError("");
    setReqSuccess("");

    if (!reqName.trim()) {
      setReqError("Member name is required.");
      setReqLoading(false);
      return;
    }
    if (!reqAge || Number(reqAge) <= 0) {
      setReqError("Please enter a valid age.");
      setReqLoading(false);
      return;
    }
    if (reqAadhaar && (reqAadhaar.length !== 12 || !/^\d+$/.test(reqAadhaar))) {
      setReqError("Aadhaar number must be exactly 12 digits.");
      setReqLoading(false);
      return;
    }

    try {
      await apiFetch("/api/customer/family-member-request", {
        method: "POST",
        body: JSON.stringify({
          name: reqName,
          age: Number(reqAge),
          relation: reqRelation,
          aadhaarNumber: reqAadhaar,
          reason: reqReason,
        }),
      });

      setReqSuccess("Request submitted to Area Officer successfully!");
      setReqName("");
      setReqAge("");
      setReqRelation("Spouse");
      setReqAadhaar("");
      setReqReason("");

      // Refresh family requests list
      const reqs = await apiFetch("/api/customer/family-member-requests");
      setFamilyRequests(reqs);

      setTimeout(() => {
        setShowRequestModal(false);
        setReqSuccess("");
      }, 1500);
    } catch (err: any) {
      setReqError(err.message || "Failed to submit request.");
    } finally {
      setReqLoading(false);
    }
  };

  const handleCustomerSubmitGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!newGrvMessage.trim()) {
      setGrvErrorMsg("Please write your complaint details.");
      return;
    }

    setSubmittingGrv(true);
    setGrvErrorMsg("");
    setGrvSuccessMsg("");

    try {
      const res = await apiFetch("/api/public/grievances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citizenName: profile.name,
          rationCardNo: profile.bplCardNumber,
          email: profile.email,
          phone: profile.phone,
          officerId: profile.areaOfficerId || "officer-1",
          category: newGrvCategory,
          message: newGrvMessage.trim(),
        }),
      });

      setGrvSuccessMsg(res.message || "Grievance ticket filed successfully!");
      setNewGrvMessage("");
      const updated = await apiFetch("/api/customer/grievances").catch(() => []);
      setCustomerGrievances(updated);
    } catch (err: any) {
      setGrvErrorMsg(err.message || "Failed to submit grievance.");
    } finally {
      setSubmittingGrv(false);
    }
  };

  const handleDeleteCustomerGrievance = async () => {
    if (!grievanceToDelete) return;
    setDeletingGrv(true);
    setGrvErrorMsg("");
    setGrvSuccessMsg("");

    try {
      const res = await apiFetch(`/api/customer/grievances/${grievanceToDelete.id}`, {
        method: "DELETE",
      });

      setCustomerGrievances((prev) =>
        prev.filter((g) => g.id !== grievanceToDelete.id && g.ticketNumber !== grievanceToDelete.ticketNumber)
      );
      setGrvSuccessMsg(res.message || `Grievance ticket #${grievanceToDelete.ticketNumber} deleted and withdrawn.`);
      setGrievanceToDelete(null);
    } catch (err: any) {
      setGrvErrorMsg(err.message || "Failed to delete grievance ticket.");
      setGrievanceToDelete(null);
    } finally {
      setDeletingGrv(false);
    }
  };

  const handleDeleteDistribution = async () => {
    if (!distributionToDelete) return;
    setDeletingDistribution(true);
    try {
      const res = await apiFetch(`/api/customer/distributions/${distributionToDelete.id}`, {
        method: "DELETE",
      });
      setHistory((prev) => prev.filter((d) => d.id !== distributionToDelete.id));
      alert(res.message || "Distribution record deleted successfully.");
      setDistributionToDelete(null);
    } catch (err: any) {
      alert(err.message || "Failed to delete distribution record.");
      setDistributionToDelete(null);
    } finally {
      setDeletingDistribution(false);
    }
  };

  const handleDownloadPDF = async () => {
    const receiptElem = document.getElementById("printable-receipt-modal");
    const voucherNo = selectedReceipt?.distribution?.receiptNumber || "receipt";
    if (receiptElem) {
      await downloadElementAsPDF(receiptElem, `Official_Ration_Receipt_${voucherNo}.pdf`);
    }
  };

  const handlePrint = async () => {
    const receiptElem = document.getElementById("printable-receipt-modal");
    const voucherNo = selectedReceipt?.distribution?.receiptNumber || "receipt";
    
    // Also trigger PDF generation in background
    if (receiptElem) {
      downloadElementAsPDF(receiptElem, `Official_Ration_Receipt_${voucherNo}.pdf`).catch(() => {});
    }

    // Trigger print dialog via iframe or fallback
    try {
      let iframe = document.getElementById("customer-receipt-print-iframe") as HTMLIFrameElement | null;
      if (!iframe) {
        iframe = document.createElement("iframe");
        iframe.id = "customer-receipt-print-iframe";
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0px";
        iframe.style.height = "0px";
        iframe.style.border = "none";
        iframe.style.visibility = "hidden";
        document.body.appendChild(iframe);
      }

      const contentHtml = receiptElem ? receiptElem.innerHTML : "";
      const doc = iframe.contentWindow?.document || iframe.contentDocument;

      if (doc && contentHtml) {
        doc.open();
        doc.write(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>BPL Smart Ration Distribution Receipt - ${voucherNo}</title>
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
    ${contentHtml}
  </body>
</html>`);
        doc.close();

        setTimeout(() => {
          try {
            iframe?.contentWindow?.focus();
            iframe?.contentWindow?.print();
          } catch (err) {
            window.print();
          }
        }, 300);
        return;
      }
    } catch (e) {
      console.warn("Iframe print failed, calling window.print()", e);
    }

    window.print();
  };

  const handleOpenReceipt = async (distId: string) => {
    try {
      const receiptData = await apiFetch(`/api/customer/receipt/${distId}`);
      setSelectedReceipt(receiptData);
    } catch (e) {
      alert("Failed to load receipt: " + (e as Error).message);
    }
  };

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0f172a] flex flex-col justify-center items-center">
        <div className="w-10 h-10 border-4 border-blue-900 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-600 dark:text-[#94a3b8] font-medium">Verifying Credentials & Loading Records...</p>
      </div>
    );
  }

  const familySize = profile?.familyMembers?.length || 1;
  const itemRates = { rice: 5, wheat: 3, fingerMillet: 4 }; // Per person values
  const totalAllotment = {
    rice: itemRates.rice * familySize,
    wheat: itemRates.wheat * familySize,
    fingerMillet: itemRates.fingerMillet * familySize,
  };

  return (
    <div className="flex h-screen w-full bg-slate-50 dark:bg-[#0f172a] font-sans text-slate-900 dark:text-[#f8fafc] overflow-hidden">
      {/* Left Sidebar */}
      <aside className="w-64 bg-blue-900 text-white flex flex-col border-r border-blue-800 shrink-0 no-print">
        <div className="p-6 border-b border-blue-800 flex items-center space-x-3">
          <div className="w-8 h-8 bg-white rounded flex items-center justify-center font-bold text-blue-900">
            {profile?.name?.charAt(0) || "U"}
          </div>
          <div>
            <span className="font-bold text-sm tracking-tight block">CARD PORTAL</span>
            <span className="text-[10px] text-blue-300 block">BPL CARD ACCOUNT</span>
          </div>
        </div>
        
        {/* Navigation Links */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          <button
            onClick={() => setActiveTab("card")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "card" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <UserCheck className="w-4 h-4 mr-3 text-blue-300" />
            BPL Card Details
          </button>
          
          <button
            onClick={() => setActiveTab("stock")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "stock" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <Package className="w-4 h-4 mr-3 text-blue-300" />
            Warehouse Stock
          </button>

          <button
            onClick={() => setActiveTab("history")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "history" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <History className="w-4 h-4 mr-3 text-blue-300" />
            Distribution History
          </button>

          <button
            onClick={() => setActiveTab("schedule")}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "schedule" 
                ? "bg-blue-800 text-white" 
                : "text-blue-100 hover:bg-blue-800 hover:text-white"
            }`}
          >
            <Calendar className="w-4 h-4 mr-3 text-blue-300" />
            Schedules & Drive Slots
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
            <span>Grievance Desk</span>
          </button>


        </nav>

        {/* Footer profile info */}
        <div className="p-4 bg-blue-950 border-t border-blue-800">
          <div className="flex items-center space-x-3 text-xs">
            <div className="w-8 h-8 bg-amber-400 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-blue-950">
              {profile?.name?.charAt(0) || "U"}
            </div>
            <div>
              <p className="font-semibold text-slate-100 truncate w-32">{profile?.name}</p>
              <p className="text-blue-400">Cardholder</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Main Content Panel */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <header className="h-16 bg-white dark:bg-[#0f172a] border-b border-slate-200 dark:border-[#334155] flex items-center justify-between px-6 sm:px-7 shrink-0 no-print transition-colors duration-200">
          <div>
            <h1 className="text-lg font-bold text-slate-800 dark:text-white">Ration Card Portal</h1>
            <p className="text-[10px] text-slate-400 dark:text-[#94a3b8] font-medium">Public Food Grain Security System</p>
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
        <div className="flex-1 p-8 space-y-6 no-print">

          {/* TAB 1: CARD DETAILS */}
          {activeTab === "card" && (
            <div className="space-y-6">
              {/* Digital Ration Smart Card */}
              <DigitalRationCard 
                customer={profile} 
                officerName={profile?.areaOfficerName}
                onViewHistory={() => setActiveTab("history")} 
              />

              {/* Profile Details Card */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                <div className="flex justify-between items-center mb-6 border-b border-slate-50 pb-4">
                  <div>
                    <h3 className="font-display font-bold text-slate-800 text-base flex items-center gap-2">
                      <User className="w-4.5 h-4.5 text-blue-950" />
                      Cardholder Personal Profile
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Manage your digital BPL card registration details</p>
                  </div>
                  {!isEditing && (
                    <button
                      onClick={() => {
                        setEditName(profile?.name || "");
                        setEditPhone(profile?.phone || "");
                        setEditEmail(profile?.email || "");
                        setEditAadhaar(profile?.aadhaarNumber || "");
                        setEditDob(profile?.dob || "");
                        setEditGender(profile?.gender || "");
                        setEditAddress(profile?.address || "");
                        setEditDistrict(profile?.district || "");
                        setEditTaluk(profile?.taluk || "");
                        setEditVillage(profile?.village || "");
                        setEditPinCode(profile?.pinCode || "");
                        setEditFamilyHead(profile?.familyHeadName || "");
                        setEditFamilyMembers(profile?.familyMembers ? [...profile.familyMembers] : []);
                        setSaveError("");
                        setIsEditing(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit Details
                    </button>
                  )}
                </div>

                {saveSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl text-xs font-semibold mb-4 flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600" />
                    Profile details updated successfully everywhere!
                  </div>
                )}

                {saveError && (
                  <div className="p-3 bg-red-50 border border-red-100 text-red-800 rounded-xl text-xs font-semibold mb-4 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                    {saveError}
                  </div>
                )}

                {!isEditing ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-xs text-slate-600 font-medium">
                    <div className="space-y-1.5 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">BPL Card Number</p>
                      <p className="font-mono text-blue-900 font-bold text-sm">{profile?.bplCardNumber}</p>
                      <span className="text-[9px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded font-bold">Unchangeable ID</span>
                    </div>

                    <div className="space-y-1 bg-slate-50/30 p-3 rounded-xl border border-slate-50">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Full Name</p>
                      <p className="text-slate-900 font-bold text-sm">{profile?.name || "-"}</p>
                    </div>

                    <div className="space-y-1 bg-slate-50/30 p-3 rounded-xl border border-slate-50">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Mobile Number</p>
                      <p className="text-slate-900 font-bold text-sm">{profile?.phone || "-"}</p>
                    </div>

                    <div className="space-y-1 bg-slate-50/30 p-3 rounded-xl border border-slate-50">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Email Address</p>
                      <p className="text-slate-900 font-semibold">{profile?.email || "-"}</p>
                    </div>

                    <div className="space-y-1 bg-slate-50/30 p-3 rounded-xl border border-slate-50">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Aadhaar Number</p>
                      <p className="text-slate-900 font-bold text-sm font-mono">{profile?.aadhaarNumber || "-"}</p>
                    </div>

                    <div className="space-y-1 bg-slate-50/30 p-3 rounded-xl border border-slate-50">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Date of Birth / Gender</p>
                      <p className="text-slate-900 font-semibold">{profile?.dob ? new Date(profile.dob).toLocaleDateString("en-IN") : "-"} ({profile?.gender || "-"})</p>
                    </div>

                    <div className="space-y-1 bg-slate-50/30 p-3 rounded-xl border border-slate-50 md:col-span-2 lg:col-span-3">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Residential Address</p>
                      <p className="text-slate-900 font-bold text-sm">{profile?.address || "-"}</p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2 pt-2 border-t border-slate-100 text-[11px]">
                        <div>
                          <span className="text-slate-400 font-bold block text-[9px] uppercase">District</span>
                          <span className="font-semibold text-slate-800">{profile?.district || "-"}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold block text-[9px] uppercase">Taluk</span>
                          <span className="font-semibold text-slate-800">{profile?.taluk || "-"}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold block text-[9px] uppercase">Village/Town</span>
                          <span className="font-semibold text-slate-800">{profile?.village || "-"}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 font-bold block text-[9px] uppercase">PIN Code</span>
                          <span className="font-mono font-semibold text-slate-800">{profile?.pinCode || "-"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1 bg-slate-50/30 p-3 rounded-xl border border-slate-50 md:col-span-2">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Authorized Family Head</p>
                      <p className="text-slate-900 font-bold text-sm">{profile?.familyHeadName || profile?.name || "-"}</p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSaveProfile} className="space-y-6 text-xs text-slate-700">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="block font-bold text-slate-500">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-500">Mobile Number (10 Digits) *</label>
                        <input
                          type="text"
                          maxLength={10}
                          required
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value.replace(/\D/g, ""))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-500">Email Address</label>
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-500">Aadhaar Number (12 Digits) *</label>
                        <input
                          type="text"
                          maxLength={12}
                          required
                          value={editAadhaar}
                          onChange={(e) => setEditAadhaar(e.target.value.replace(/\D/g, ""))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-500 flex items-center justify-between">
                          <span>Date of Birth</span>
                          {editDob && calculateAgeFromDob(editDob) !== null && (
                            <span className="text-[10px] font-extrabold text-blue-900 bg-blue-100 px-2 py-0.5 rounded-md border border-blue-200">
                              Calculated Age: {calculateAgeFromDob(editDob)} Yrs
                            </span>
                          )}
                        </label>
                        <input
                          type="date"
                          min="1900-01-01"
                          max={new Date().toISOString().split("T")[0]}
                          value={editDob}
                          onChange={(e) => setEditDob(sanitizeDateInput(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                        />
                        {editDob && calculateAgeFromDob(editDob) !== null && (
                          <p className="text-[10px] text-emerald-700 font-bold mt-0.5 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                            Auto-calculated age: <strong>{calculateAgeFromDob(editDob)} years old</strong>
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-500">Gender</label>
                        <select
                          value={editGender}
                          onChange={(e) => setEditGender(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-semibold"
                        >
                          <option value="">Select Gender</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Third Gender">Third Gender / Other</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="space-y-1">
                        <label className="block font-bold text-slate-500">Residential Address</label>
                        <input
                          type="text"
                          value={editAddress}
                          onChange={(e) => setEditAddress(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                        />
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="space-y-1">
                          <label className="block font-bold text-slate-500">District</label>
                          <input
                            type="text"
                            value={editDistrict}
                            onChange={(e) => setEditDistrict(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block font-bold text-slate-500">Taluk</label>
                          <input
                            type="text"
                            value={editTaluk}
                            onChange={(e) => setEditTaluk(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block font-bold text-slate-500">Village / Town</label>
                          <input
                            type="text"
                            value={editVillage}
                            onChange={(e) => setEditVillage(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block font-bold text-slate-500">PIN Code</label>
                          <input
                            type="text"
                            maxLength={6}
                            value={editPinCode}
                            onChange={(e) => setEditPinCode(e.target.value.replace(/\D/g, ""))}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="block font-bold text-slate-500">Family Head Name</label>
                          <input
                            type="text"
                            value={editFamilyHead}
                            onChange={(e) => setEditFamilyHead(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 font-medium"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="p-4 bg-amber-50 border border-amber-200/80 rounded-xl text-xs text-amber-900 space-y-1">
                        <p className="font-bold flex items-center gap-1.5 text-amber-900">
                          <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
                          Family Member Addition & Modifications
                        </p>
                        <p className="text-amber-800 leading-relaxed">
                          To maintain official Aadhaar & biometric verification, family member additions are managed by your Area Officer. Use the <strong>"Request Add Family Member"</strong> button in your dashboard to submit an addition request.
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saveLoading}
                        className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                      >
                        {saveLoading ? (
                          <>Saving...</>
                        ) : (
                          <>
                            <Save className="w-3.5 h-3.5" />
                            Save Profile Updates
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Family Members Header & Requests Section */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="font-display font-bold text-slate-800 text-base flex items-center gap-2">
                    <UserCheck className="w-4.5 h-4.5 text-blue-950" />
                    Registered Family Members ({familySize})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowRequestModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs shadow-sm transition-all cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" /> Request Add Family Member
                  </button>
                </div>

                <div className="overflow-x-auto mb-6">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                        <th className="py-3 px-2">Member Name</th>
                        <th className="py-3 px-2">Age</th>
                        <th className="py-3 px-2">Relation to Head</th>
                        <th className="py-3 px-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 font-medium text-slate-700">
                      {profile?.familyMembers?.map((member: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-2 text-slate-900 font-semibold">{member.name}</td>
                          <td className="py-3 px-2">{member.age} yrs</td>
                          <td className="py-3 px-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              member.relation.includes("Self") || member.relation.includes("Head")
                                ? "bg-blue-50 text-blue-800 border border-blue-100" 
                                : "bg-slate-100 text-slate-600"
                            }`}>
                              {member.relation}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleOpenEditFamilyMember(i, member)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200/80 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-xs"
                              title="Change Family Member Name, Age, and Relation"
                            >
                              <Edit2 className="w-3 h-3 text-blue-700" />
                              Edit Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Family Requests Tracking */}
                {familyRequests.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-900" />
                      Family Member Addition Requests History
                    </h4>
                    <div className="space-y-2">
                      {familyRequests.map((req) => (
                        <div key={req.id} className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-2">
                              <span>{req.member.name}</span>
                              <span className="text-slate-500 font-normal">({req.member.age} yrs, {req.member.relation})</span>
                            </div>
                            {req.member.aadhaarNumber && (
                              <p className="text-[10px] text-slate-500 font-mono mt-0.5">Aadhaar: {req.member.aadhaarNumber}</p>
                            )}
                            {req.reason && (
                              <p className="text-[11px] text-slate-600 mt-1 italic">"{req.reason}"</p>
                            )}
                            {req.officerNotes && (
                              <p className="text-[11px] text-amber-800 font-medium mt-1">Officer Remark: {req.officerNotes}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] text-slate-400 font-medium">
                              {new Date(req.requestedAt).toLocaleDateString()}
                            </span>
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
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Monthly Allotments Calculator */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                <div className="mb-4">
                  <h3 className="font-display font-bold text-slate-800 text-base flex items-center gap-2">
                    <TrendingUp className="w-4.5 h-4.5 text-blue-950" />
                    Ration Allotment Matrix
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Scale per person per month: Rice 5kg, Wheat 3kg, Finger millet 4kg</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  {/* Rice */}
                  <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm flex flex-col">
                    <div className="h-32 w-full bg-slate-100 relative overflow-hidden">
                      <img
                        src="https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=400&q=80"
                        alt="Rice Grains"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute top-2 right-2 bg-blue-900 text-white text-[9px] font-bold px-2 py-0.5 rounded-full">
                        Primary Grain
                      </div>
                    </div>
                    <div className="p-4 text-center">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Rice</p>
                      <p className="text-xl font-display font-bold text-blue-950 mt-1">{totalAllotment.rice} <span className="text-xs font-normal text-slate-500">kg</span></p>
                      <p className="text-[10px] text-slate-400 mt-1">Scale: 5kg/person</p>
                    </div>
                  </div>
                  {/* Wheat */}
                  <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm flex flex-col">
                    <div className="h-32 w-full bg-slate-100 relative overflow-hidden">
                      <img
                        src="https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=400&q=80"
                        alt="Wheat Grains"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="p-4 text-center">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Wheat</p>
                      <p className="text-xl font-display font-bold text-blue-950 mt-1">{totalAllotment.wheat} <span className="text-xs font-normal text-slate-500">kg</span></p>
                      <p className="text-[10px] text-slate-400 mt-1">Scale: 3kg/person</p>
                    </div>
                  </div>
                  {/* Finger Millet */}
                  <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm flex flex-col">
                    <div className="h-32 w-full bg-slate-100 relative overflow-hidden">
                      <img
                        src={ragiImage}
                        alt="Finger Millet"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="p-4 text-center">
                      <p className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Finger Millet (Ragi)</p>
                      <p className="text-xl font-display font-bold text-blue-950 mt-1">{totalAllotment.fingerMillet} <span className="text-xs font-normal text-slate-500">kg</span></p>
                      <p className="text-[10px] text-slate-400 mt-1">Scale: 4kg/person</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WAREHOUSE STOCK */}
          {activeTab === "stock" && (
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6">
              <div>
                <h3 className="font-display font-bold text-slate-800 text-base flex items-center gap-2">
                  <Package className="w-4.5 h-4.5 text-blue-950" />
                  Locality Godown Stock Levels
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Warehouse Counter Location: {warehouse?.locality}</p>
              </div>

              {warehouse?.godownStock ? (
                <div className="space-y-6">
                  {/* Rice Stock */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">Rice Grains</span>
                      <span className={`${
                        warehouse.godownStock.rice > 300 
                          ? "text-emerald-600" 
                          : warehouse.godownStock.rice > 100 ? "text-amber-600" : "text-red-600"
                      }`}>
                        {warehouse.godownStock.rice} kg remaining
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${
                          warehouse.godownStock.rice > 300 
                            ? "bg-emerald-500" 
                            : warehouse.godownStock.rice > 100 ? "bg-amber-500" : "bg-red-500"
                        }`}
                        style={{ width: `${Math.min(100, (warehouse.godownStock.rice / 1500) * 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Wheat Stock */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">Wheat Flour</span>
                      <span className={`${
                        warehouse.godownStock.wheat > 200 
                          ? "text-emerald-600" 
                          : warehouse.godownStock.wheat > 80 ? "text-amber-600" : "text-red-600"
                      }`}>
                        {warehouse.godownStock.wheat} kg remaining
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${
                          warehouse.godownStock.wheat > 200 
                            ? "bg-emerald-500" 
                            : warehouse.godownStock.wheat > 80 ? "bg-amber-500" : "bg-red-500"
                        }`}
                        style={{ width: `${Math.min(100, (warehouse.godownStock.wheat / 1000) * 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Finger Millet Stock */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">Finger Millet (Ragi)</span>
                      <span className={`${
                        warehouse.godownStock.fingerMillet > 150 
                          ? "text-emerald-600" 
                          : warehouse.godownStock.fingerMillet > 60 ? "text-amber-600" : "text-red-600"
                      }`}>
                        {warehouse.godownStock.fingerMillet} kg remaining
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${
                          warehouse.godownStock.fingerMillet > 150 
                            ? "bg-emerald-500" 
                            : warehouse.godownStock.fingerMillet > 60 ? "bg-amber-500" : "bg-red-500"
                        }`}
                        style={{ width: `${Math.min(100, (warehouse.godownStock.fingerMillet / 800) * 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Stock Warnings if low */}
                  {(warehouse.godownStock.rice < totalAllotment.rice || 
                    warehouse.godownStock.wheat < totalAllotment.wheat ||
                    warehouse.godownStock.fingerMillet < totalAllotment.fingerMillet) && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-2.5 text-xs">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Grain Shortage Warning</p>
                        <p className="mt-0.5 text-red-600 leading-relaxed">
                          The local warehouse currently possesses insufficient stock to satisfy your full family ration allotment. Please contact Officer {profile?.areaOfficerName} before visiting.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Stock records temporarily unavailable.</p>
              )}
            </div>
          )}

          {/* TAB 3: DISTRIBUTION HISTORY */}
          {activeTab === "history" && (
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
              <div className="mb-4">
                <h3 className="font-display font-bold text-slate-800 text-base flex items-center gap-2">
                  <History className="w-4.5 h-4.5 text-blue-950" />
                  Past Grain Distribution Records
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Summary of disbursed grains and receipt vouchers</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                      <th className="py-3 px-2">Cycle</th>
                      <th className="py-3 px-2">Voucher No</th>
                      <th className="py-3 px-2">Disbursed Quantities</th>
                      <th className="py-3 px-2">Disbursement Date</th>
                      <th className="py-3 px-2">Status</th>
                      <th className="py-3 px-2 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium text-slate-700">
                    {sortDistributionsRecentFirst(history).map((record) => (
                      <tr key={record.id}>
                        <td className="py-4 px-2 text-slate-900 font-semibold whitespace-nowrap">{record.month} {record.year}</td>
                        <td className="py-4 px-2 font-mono text-slate-500 font-semibold">{record.receiptNumber}</td>
                        <td className="py-4 px-2 text-slate-600">
                          Rice: {record.items.rice}kg, Wheat: {record.items.wheat}kg, Finger Millet: {record.items.fingerMillet || 0}kg
                        </td>
                        <td className="py-4 px-2">
                          {record.distributedDate ? new Date(record.distributedDate).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric"
                          }) : "-"}
                        </td>
                        <td className="py-4 px-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            record.status === "distributed" 
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200/60" 
                              : "bg-amber-50 text-amber-800 border border-amber-200/60"
                          }`}>
                            {record.status}
                          </span>
                        </td>
                        <td className="py-4 px-2 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleOpenReceipt(record.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-all duration-150"
                            >
                              <FileText className="w-3.5 h-3.5 text-slate-400" />
                              View
                            </button>
                            <button
                              onClick={() => setDistributionToDelete(record)}
                              className="inline-flex items-center gap-1.5 px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-bold border border-rose-200/60 cursor-pointer transition-all"
                              title="Delete Distribution Record"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                              Delete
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

          {/* TAB 4: SCHEDULE & RECEIPTS */}
          {activeTab === "schedule" && (
            <div className="space-y-6">
              {/* Active & Completed Allotment Drives */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6">
                <div>
                  <h3 className="font-display font-bold text-slate-800 text-base flex items-center gap-2">
                    <Calendar className="w-4.5 h-4.5 text-blue-950" />
                    Locality Ration Distribution Drives
                  </h3>
                </div>

                {/* ACTIVE DRIVE */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Active Distribution Drive
                  </h4>

                  {(() => {
                    const activeSchedule = (schedule && schedule.status === "Active") ? schedule : allSchedules.find((s) => s.status === "Active") || null;
                    if (!activeSchedule) {
                      return (
                        <div className="p-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                          No active allotment drive currently running in your sector.
                        </div>
                      );
                    }

                    return (
                      <div className="bg-emerald-50/40 border border-emerald-200/80 rounded-2xl p-5 space-y-4">
                        <div className="flex justify-between items-center pb-2 border-b border-emerald-100">
                          <span className="font-bold text-blue-950 text-xs uppercase tracking-wider">{activeSchedule.month} {activeSchedule.year} Allotment</span>
                          <span className="px-2.5 py-0.5 bg-emerald-500 text-white rounded-full text-[10px] font-extrabold uppercase tracking-wide">
                            🟢 ACTIVE DRIVE
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          <div className="flex items-center gap-2.5 text-slate-700">
                            <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                            <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Drive Duration Window</p>
                              <p className="font-bold text-slate-900">
                                {new Date(activeSchedule.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                {" — "}
                                {new Date(activeSchedule.endDate || activeSchedule.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 text-slate-700">
                            <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                            <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dispensation Hours</p>
                              <p className="font-semibold text-slate-900">{activeSchedule.startTime} - {activeSchedule.endTime}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 text-slate-700">
                            <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                            <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Distribution Outlet</p>
                              <p className="font-semibold text-slate-900">{activeSchedule.locality}</p>
                            </div>
                          </div>
                        </div>

                        {activeSchedule.notes && (
                          <p className="p-3 bg-white border border-emerald-100 rounded-xl text-xs text-slate-600 font-medium leading-relaxed">
                            📌 <strong>Special Note:</strong> {activeSchedule.notes}
                          </p>
                        )}

                        {/* DRIVE ATTENDANCE REQUEST SECTION */}
                        <div className="pt-3 border-t border-emerald-100">
                          {(() => {
                            const activeReq = driveRequests.find(
                              (r) => r.scheduleId === activeSchedule.id && r.status !== "Cancelled" && r.status !== "Rejected"
                            );
                            const cancelledReq = driveRequests.find(
                              (r) => r.scheduleId === activeSchedule.id && (r.status === "Cancelled" || r.status === "Rejected")
                            );

                            return activeReq ? (
                              <div className="bg-white border border-blue-200 rounded-xl p-4 space-y-3 shadow-xs">
                                <div className="flex flex-wrap justify-between items-center gap-2">
                                  <div className="flex items-center gap-2">
                                    <CalendarCheck className="w-4.5 h-4.5 text-blue-950" />
                                    <h5 className="font-bold text-slate-900 text-xs">Drive Attendance Registration</h5>
                                  </div>
                                  <span
                                    className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                                      activeReq.status === "Pending"
                                        ? "bg-amber-50 text-amber-800 border-amber-200"
                                        : activeReq.status === "Confirmed"
                                        ? "bg-blue-50 text-blue-900 border-blue-300"
                                        : activeReq.status === "Ration Collected"
                                        ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                        : "bg-slate-100 text-slate-600 border-slate-200"
                                    }`}
                                  >
                                    {activeReq.status === "Pending" && "⏳ Request Submitted"}
                                    {activeReq.status === "Confirmed" && "✅ Slot Confirmed"}
                                    {activeReq.status === "Ration Collected" && "🎉 Ration Collected"}
                                  </span>
                                </div>

                                <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-xs space-y-1 text-slate-800">
                                  {activeReq.status === "Pending" && (
                                    <div className="space-y-2">
                                      <p className="leading-relaxed">
                                        🔔 <strong>Your request is submitted!</strong> You can attend the drive on your requested date <strong>{activeReq.preferredDate}</strong> during slot <strong>{activeReq.preferredTimeSlot}</strong>. Your Area Officer will verify and update your status upon arrival.
                                      </p>
                                      <div className="pt-2 flex justify-end">
                                        <button
                                          type="button"
                                          onClick={() => handleCancelCustomerDriveRequest(activeReq.id)}
                                          disabled={driveReqSubmitting}
                                          className="text-[11px] font-bold text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 cursor-pointer flex items-center gap-1 transition-all"
                                        >
                                          <X className="w-3 h-3 text-rose-600" />
                                          Withdraw Request & Pick Different Slot
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                  {activeReq.status === "Confirmed" && (
                                    <p className="leading-relaxed text-blue-950 font-semibold">
                                      🎉 <strong>Slot Confirmed!</strong> Your request is approved by Area Officer. You can attend the drive at {activeSchedule.locality} on <strong>{activeReq.preferredDate}</strong> ({activeReq.preferredTimeSlot}). Please present your BPL card.
                                    </p>
                                  )}
                                  {activeReq.status === "Ration Collected" && (
                                    <p className="leading-relaxed text-emerald-950 font-bold">
                                      ✨ <strong>Ration Allotted & Collected!</strong> Area Officer has marked your status as Ration Collected. Digital receipt has been generated.
                                    </p>
                                  )}
                                  {activeReq.officerNotes && (
                                    <p className="text-[11px] text-slate-500 pt-1 italic border-t border-blue-100/60 mt-1">
                                      Officer Note: {activeReq.officerNotes.replace(/[\s\.]*Carry original BPL card\.?/gi, "").trim()}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-3">
                                {cancelledReq && (
                                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-1.5 text-xs text-rose-900 animate-fadeIn">
                                    <div className="flex items-center gap-1.5 font-bold text-rose-800">
                                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                      <span>Previous Slot Request Cancelled / Rejected by Area Officer</span>
                                    </div>
                                    <p className="text-slate-700 leading-relaxed text-[11px]">
                                      Your previous request for visit date <strong>{cancelledReq.preferredDate}</strong> ({cancelledReq.preferredTimeSlot}) was cancelled.
                                    </p>
                                    {cancelledReq.officerNotes && (
                                      <p className="text-[11px] text-slate-600 italic bg-white/80 p-2 rounded-lg border border-rose-100">
                                        📌 <strong>Officer Note:</strong> {cancelledReq.officerNotes.replace(/[\s\.]*Carry original BPL card\.?/gi, "").trim()}
                                      </p>
                                    )}
                                    <p className="text-[11px] font-semibold text-rose-700 pt-0.5">
                                      👉 You have access to select an alternate date or time slot below and submit a fresh attendance request.
                                    </p>
                                  </div>
                                )}

                                <form onSubmit={handleRequestDriveAttendance} className="bg-white border border-emerald-200 rounded-xl p-4 space-y-3 shadow-xs">
                                  <div className="flex items-center gap-2">
                                    {cancelledReq ? (
                                      <RotateCcw className="w-4 h-4 text-amber-600" />
                                    ) : (
                                      <Send className="w-4 h-4 text-emerald-600" />
                                    )}
                                    <h5 className="font-bold text-slate-800 text-xs">
                                      {cancelledReq ? "Re-submit Attendance Request (Select New Slot)" : "Send Request to Officer to Attend Drive"}
                                    </h5>
                                  </div>
                                  <p className="text-[11px] text-slate-500">
                                    Request your Area Officer for slot reservation on your preferred date ({activeSchedule.scheduledDate} to {activeSchedule.endDate || activeSchedule.scheduledDate}) and timing.
                                  </p>

                                  {driveReqError && (
                                    <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-semibold">
                                      {driveReqError}
                                    </div>
                                  )}

                                  {driveReqSuccess && (
                                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-bold flex items-center gap-2 animate-fadeIn">
                                      <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                                      <div>
                                        <p>Your request submitted successfully!</p>
                                        <p className="text-[11px] font-normal text-emerald-800">You can attend the drive on your allotted date and timings.</p>
                                      </div>
                                    </div>
                                  )}

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div>
                                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Preferred Visit Date *</label>
                                      <input
                                        type="date"
                                        value={driveReqDate}
                                        min={activeSchedule.scheduledDate}
                                        max={activeSchedule.endDate || activeSchedule.scheduledDate || "2099-12-31"}
                                        onChange={(e) => setDriveReqDate(sanitizeDateInput(e.target.value))}
                                        required
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs font-semibold"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Preferred Time Slot *</label>
                                      <select
                                        value={driveReqSlot}
                                        onChange={(e) => setDriveReqSlot(e.target.value)}
                                        required
                                        className={`w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none text-xs font-semibold bg-white ${!driveReqSlot ? 'text-slate-400' : 'text-slate-800'}`}
                                      >
                                        <option value="" disabled>Select Timeslot</option>
                                        <option value="Morning (09:00 AM - 12:00 PM)">Morning (09:00 AM - 12:00 PM)</option>
                                        <option value="Afternoon (12:00 PM - 03:00 PM)">Afternoon (12:00 PM - 03:00 PM)</option>
                                        <option value="Evening (03:00 PM - 05:00 PM)">Evening (03:00 PM - 05:00 PM)</option>
                                      </select>
                                    </div>
                                  </div>

                                  <button
                                    type="submit"
                                    disabled={driveReqSubmitting}
                                    className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 transition-all"
                                  >
                                    {driveReqSubmitting ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : cancelledReq ? (
                                      <>
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        Re-send Attendance Request to Officer
                                      </>
                                    ) : (
                                      <>
                                        <Send className="w-3.5 h-3.5" />
                                        Send Attendance Request to Officer
                                      </>
                                    )}
                                  </button>
                                </form>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* COMPLETED DRIVES */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-slate-400" />
                    Completed Drives (Read-Only Reference)
                  </h4>

                  {allSchedules.filter((s) => s.status === "Completed").length === 0 ? (
                    <div className="p-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                      No completed drives logged for your sector.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {allSchedules.filter((s) => s.status === "Completed").map((s) => (
                        <div key={s.id} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/80 space-y-3 opacity-85">
                          <div className="flex justify-between items-center pb-2 border-b border-slate-200 text-xs">
                            <span className="font-bold text-slate-700 uppercase tracking-wider">{s.month} {s.year}</span>
                            <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded-full text-[9px] font-bold uppercase tracking-wider">
                              🔒 COMPLETED (READ-ONLY)
                            </span>
                          </div>

                          <div className="space-y-2 text-xs">
                            <div className="flex items-center gap-2 text-slate-600">
                              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                              <p className="font-semibold text-slate-800">
                                {new Date(s.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                {" — "}
                                {new Date(s.endDate || s.scheduledDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 text-slate-500">
                              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                              <p className="font-medium text-slate-600">{s.startTime} - {s.endTime}</p>
                            </div>
                            <div className="flex items-center gap-2 text-slate-500">
                              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                              <p className="font-medium text-slate-600">{s.locality}</p>
                            </div>
                          </div>

                          <div className="p-2 bg-slate-100 rounded-lg text-[10px] text-slate-500 font-normal leading-relaxed">
                            🔒 <strong>Drive Completed:</strong> The allotted end date has passed. This drive is now closed for registrations and participation. Retained for record reference.
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* View active receipt list */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                <h3 className="font-display font-bold text-slate-800 text-base mb-4 flex items-center gap-2">
                  <FileCheck className="w-4.5 h-4.5 text-blue-950" />
                  Print Active Distribution Receipts
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sortDistributionsRecentFirst(history).map((record) => (
                    <div key={record.id} className="border border-slate-100 bg-slate-50/50 hover:bg-slate-50 rounded-xl p-4 flex justify-between items-center transition-all duration-150">
                      <div>
                        <p className="text-xs font-bold text-slate-800">{record.month} {record.year} Allotment</p>
                        <p className="font-mono text-[10px] text-slate-400 mt-1 font-semibold">RCPT ID: {record.receiptNumber}</p>
                      </div>
                      <button
                        onClick={() => handleOpenReceipt(record.id)}
                        className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* GRIEVANCES TAB MODULE FOR CARDHOLDERS */}
          {activeTab === "grievances" && (
            <div className="space-y-6">
              {/* Header card */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-display font-bold text-slate-900 flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-blue-900" />
                    Public Grievance & Complaint Desk
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Directly submit complaints regarding stock, biometric issues, FPS shops, or schedules to your designated Area Officer.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      const updated = await apiFetch("/api/customer/grievances").catch(() => []);
                      setCustomerGrievances(updated);
                    }}
                    className="px-3 py-2 text-slate-600 hover:bg-slate-100 rounded-xl transition-all border border-slate-200 cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <RefreshCw className="w-4 h-4 text-slate-500" />
                    <span>Refresh Tickets</span>
                  </button>
                </div>
              </div>

              {/* Form to submit new grievance ticket */}
              <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-sm space-y-4">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                  <Plus className="w-4 h-4 text-blue-900" />
                  File a New Public Grievance Ticket
                </h4>

                {grvErrorMsg && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                    {grvErrorMsg}
                  </div>
                )}

                {grvSuccessMsg && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                    <span>{grvSuccessMsg}</span>
                  </div>
                )}

                <form onSubmit={handleCustomerSubmitGrievance} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Grievance Category *</label>
                      <select
                        value={newGrvCategory}
                        onChange={(e) => setNewGrvCategory(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl font-semibold text-slate-800 bg-slate-50 focus:outline-none"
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

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Assigned Area Officer</label>
                      <input
                        type="text"
                        disabled
                        value={`${profile?.areaOfficerName || "Area Officer"} (${profile?.locality || "Your Ward"})`}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 bg-slate-100 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Complaint / Request Details *</label>
                    <textarea
                      required
                      rows={3}
                      value={newGrvMessage}
                      onChange={(e) => setNewGrvMessage(e.target.value)}
                      placeholder="Describe your issue or complaint in detail..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/10"
                    ></textarea>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingGrv}
                      className="px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {submittingGrv ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Submitting Ticket...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 text-amber-300" />
                          Submit Ticket
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* List of Filed Grievances */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                  <History className="w-4 h-4 text-blue-900" />
                  Your Filed Grievance Tickets ({customerGrievances.length})
                </h4>

                {customerGrievances.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 space-y-2 border border-dashed border-slate-200 rounded-2xl">
                    <HelpCircle className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-xs font-medium text-slate-500">No grievance tickets filed yet under card #{profile?.bplCardNumber}.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {customerGrievances.map((grv) => (
                      <div key={grv.id} className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-3">
                        <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-200 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="badge-grievance-id">
                              #{grv.ticketNumber}
                            </span>
                            <span className="font-bold text-slate-800 text-xs">{grv.category}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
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

                            {/* Citizens can delete tickets while status is Pending or Rejected */}
                            {(grv.status === "Pending" || grv.status === "Rejected") && (
                              <button
                                type="button"
                                onClick={() => setGrievanceToDelete(grv)}
                                title={grv.status === "Pending" ? "Delete / withdraw pending ticket" : "Delete rejected ticket record"}
                                className={`ml-1 px-2.5 py-1 text-[11px] font-bold rounded-lg flex items-center gap-1 transition-all cursor-pointer shadow-2xs hover:shadow-xs border ${
                                  grv.status === "Rejected"
                                    ? "text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border-rose-200"
                                    : "text-amber-800 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 border-amber-200"
                                }`}
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                <span>Delete Ticket</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-700 leading-relaxed italic">
                          "{grv.message}"
                        </p>

                        {grv.officerReply ? (
                          <div className={`p-3 border rounded-xl text-xs space-y-1 ${
                            grv.status === "Rejected"
                              ? "bg-rose-50/50 border-rose-200"
                              : "bg-white border-blue-200"
                          }`}>
                            <div className="flex items-center justify-between gap-2">
                              <p className={`font-bold flex items-center gap-1.5 ${
                                grv.status === "Rejected" ? "text-rose-950" : "text-blue-950"
                              }`}>
                                <ShieldCheck className={`w-4 h-4 ${grv.status === "Rejected" ? "text-rose-600" : "text-emerald-600"}`} />
                                Officer {grv.status === "Rejected" ? "Rejection Reason & Note" : "Resolution / Reply"} ({grv.officerName || "Area Officer"}):
                              </p>
                              {grv.status === "Rejected" && (
                                <button
                                  type="button"
                                  onClick={() => setGrievanceToDelete(grv)}
                                  className="text-[11px] font-bold text-rose-700 hover:text-rose-900 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3 h-3 text-rose-600" />
                                  <span>Delete Record</span>
                                </button>
                              )}
                            </div>
                            <p className="text-slate-800 font-medium">{grv.officerReply}</p>
                          </div>
                        ) : (
                          <div className="p-2.5 bg-amber-50/70 border border-amber-200/80 rounded-xl text-[11px] text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <p className="font-medium flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>Awaiting response from Area Officer. You can delete or withdraw this ticket until an officer updates the status.</span>
                            </p>
                            <button
                              type="button"
                              onClick={() => setGrievanceToDelete(grv)}
                              className="text-[11px] font-bold text-rose-700 hover:text-rose-800 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3 text-rose-600" />
                              Withdraw Ticket
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}



        </div>
      </main>

      {/* Styled Popup Printable Receipt Modal */}
      {selectedReceipt && (
        <div 
          onClick={() => setSelectedReceipt(null)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-start md:items-center justify-center p-4 md:p-10 z-50 overflow-y-auto no-print cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-auto overflow-hidden border border-slate-100 cursor-default flex flex-col"
          >
            {/* Modal Controls */}
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center no-print">
              <h4 className="font-display font-bold text-sm">Government Voucher Receipt</h4>
              <button
                onClick={() => setSelectedReceipt(null)}
                className="p-1.5 hover:bg-white/10 text-white/85 hover:text-white rounded-lg transition-all flex items-center justify-center cursor-pointer"
                title="Close and Go Back"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const voucherNo = selectedReceipt.distribution?.receiptNumber || "RCPT10008";
              const recipientName = selectedReceipt.customer?.name || profile?.name || "Cardholder";
              const bplCardNo = selectedReceipt.customer?.bplCardNumber || profile?.bplCardNumber || "N/A";
              const recipientAddress = selectedReceipt.customer?.address || profile?.address || "Indiranagar, Bengaluru";
              const officerName = selectedReceipt.officer?.name || "Rajesh Kumar";
              const officerCenter = selectedReceipt.officer?.locality || "Indiranagar Sector 4";
              const distributionCycle = `${selectedReceipt.distribution?.month || "June"} ${selectedReceipt.distribution?.year || 2026}`;

              const beneficiaries = (selectedReceipt.customer?.familyMembers && selectedReceipt.customer.familyMembers.length > 0)
                ? selectedReceipt.customer.familyMembers
                : (profile?.familyMembers && profile.familyMembers.length > 0)
                ? profile.familyMembers
                : [{ name: recipientName, relation: "Self" }];

              const beneficiaryPairs: any[][] = [];
              for (let i = 0; i < beneficiaries.length; i += 2) {
                beneficiaryPairs.push(beneficiaries.slice(i, i + 2));
              }

              const beneficiaryCount = beneficiaries.length || 1;
              const totalRice = (
                selectedReceipt.distribution?.items?.rice && selectedReceipt.distribution.items.rice > 0
                  ? Number(selectedReceipt.distribution.items.rice)
                  : beneficiaryCount * 5
              ).toFixed(2) + " kg";

              const totalWheat = (
                selectedReceipt.distribution?.items?.wheat && selectedReceipt.distribution.items.wheat > 0
                  ? Number(selectedReceipt.distribution.items.wheat)
                  : beneficiaryCount * 3
              ).toFixed(2) + " kg";

              const totalMillet = (
                selectedReceipt.distribution?.items?.fingerMillet !== undefined && selectedReceipt.distribution.items.fingerMillet !== null && selectedReceipt.distribution.items.fingerMillet > 0
                  ? Number(selectedReceipt.distribution.items.fingerMillet)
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

              const disbursementDateTime = formatReceiptDisbursementDate(selectedReceipt.distribution?.distributedDate);
              const generationTime = formatReceiptGenerationTime();

              return (
                <div id="printable-receipt-modal" className="receipt-container p-8 space-y-6 text-slate-900 dark:text-[#F8FAFC] bg-white dark:bg-[#111827]">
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
              );
            })()}

            {/* Modal Footer (No print) with prominent return/close buttons */}
            <div className="bg-slate-50 dark:bg-slate-900/90 border-t border-slate-100 dark:border-slate-800 px-6 py-4 flex justify-between items-center no-print">
              <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Click outside or press the buttons to close</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-lg transition-all cursor-pointer border border-slate-300/40 dark:border-slate-700"
                >
                  Go Back to Dashboard
                </button>
                <button
                  onClick={handleDownloadPDF}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Request Family Member Addition Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 relative">
            <button
              onClick={() => setShowRequestModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-display font-bold text-slate-900 text-lg mb-1 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-amber-500" />
              Request Family Member Addition
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Your request will be submitted to Area Officer <strong className="text-slate-700">{profile?.areaOfficerName || "Area Officer"}</strong> for review & verification.
            </p>

            {reqError && (
              <div className="mb-3 p-3 bg-red-50 text-red-700 text-xs rounded-xl font-medium border border-red-200">
                {reqError}
              </div>
            )}
            {reqSuccess && (
              <div className="mb-3 p-3 bg-green-50 text-green-700 text-xs rounded-xl font-medium border border-green-200">
                {reqSuccess}
              </div>
            )}

            <form onSubmit={handleSendFamilyRequest} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Name of Family Member *</label>
                <input
                  type="text"
                  required
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="e.g. Radhika Pujari"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Date of Birth</span>
                  {reqDob && calculateAgeFromDob(reqDob) !== null && (
                    <span className="text-[10px] font-extrabold text-blue-900 bg-blue-100 px-2 py-0.5 rounded-md border border-blue-200">
                      Calculated Age: {calculateAgeFromDob(reqDob)} Yrs
                    </span>
                  )}
                </label>
                <input
                  type="date"
                  min="1900-01-01"
                  max={new Date().toISOString().split("T")[0]}
                  value={reqDob}
                  onChange={(e) => {
                    const selectedDob = sanitizeDateInput(e.target.value);
                    setReqDob(selectedDob);
                    const computedAge = calculateAgeFromDob(selectedDob);
                    if (computedAge !== null) {
                      setReqAge(computedAge.toString());
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                    <span>Age (Years) *</span>
                    {reqDob && calculateAgeFromDob(reqDob) !== null && (
                      <span className="text-[9px] text-emerald-700 font-extrabold">Auto-filled</span>
                    )}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    value={reqAge}
                    onChange={(e) => setReqAge(e.target.value)}
                    placeholder="e.g. 24"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Relation to Head *</label>
                  <select
                    value={reqRelation}
                    onChange={(e) => setReqRelation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                  >
                    <option value="Spouse">Spouse</option>
                    <option value="Son">Son</option>
                    <option value="Daughter">Daughter</option>
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Dependent">Dependent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Aadhaar Number (Optional)</label>
                <input
                  type="text"
                  maxLength={12}
                  value={reqAadhaar}
                  onChange={(e) => setReqAadhaar(e.target.value.replace(/\D/g, ""))}
                  placeholder="12 digit Aadhaar number"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason / Notes for Addition</label>
                <textarea
                  rows={2}
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="e.g., Marriage, Birth of child, Relocation"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reqLoading}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  {reqLoading ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Family Member Modal */}
      {editingFamilyIndex !== null && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 relative">
            <button
              onClick={() => setEditingFamilyIndex(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-1">
              <div className="p-2 bg-blue-50 text-blue-900 rounded-xl border border-blue-100">
                <UserCheck className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-slate-900 text-lg">
                Edit Family Member
              </h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Update this family member's Name, Age, and Relationship to Head.
            </p>

            {familyEditError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium mb-4">
                {familyEditError}
              </div>
            )}

            {familyEditSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-bold mb-4 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                {familyEditSuccess}
              </div>
            )}

            <form onSubmit={handleSaveFamilyMember} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={editFamilyName}
                  onChange={(e) => setEditFamilyName(e.target.value.replace(/[^a-zA-Z\s.']/g, ""))}
                  placeholder="Enter member's full name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Date of Birth</span>
                  {editFamilyDob && calculateAgeFromDob(editFamilyDob) !== null && (
                    <span className="text-[10px] font-extrabold text-blue-900 bg-blue-100 px-2 py-0.5 rounded-md border border-blue-200">
                      Calculated Age: {calculateAgeFromDob(editFamilyDob)} Yrs
                    </span>
                  )}
                </label>
                <input
                  type="date"
                  min="1900-01-01"
                  max={new Date().toISOString().split("T")[0]}
                  value={editFamilyDob}
                  onChange={(e) => {
                    const selectedDob = sanitizeDateInput(e.target.value);
                    setEditFamilyDob(selectedDob);
                    const computedAge = calculateAgeFromDob(selectedDob);
                    if (computedAge !== null) {
                      setEditFamilyAge(computedAge);
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span>
                    Age (Years) <span className="text-rose-500">*</span>
                  </span>
                  {editFamilyDob && calculateAgeFromDob(editFamilyDob) !== null && (
                    <span className="text-[9px] text-emerald-700 font-extrabold">Auto-filled</span>
                  )}
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  required
                  value={editFamilyAge}
                  onChange={(e) => setEditFamilyAge(e.target.value)}
                  placeholder="Age in years"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Relation to Family Head <span className="text-rose-500">*</span>
                </label>
                <select
                  value={editFamilyRelation}
                  onChange={(e) => setEditFamilyRelation(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold text-slate-800 cursor-pointer"
                >
                  <option value="Self (Head)">Self (Head)</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Son">Son</option>
                  <option value="Daughter">Daughter</option>
                  <option value="Father">Father</option>
                  <option value="Mother">Mother</option>
                  <option value="Brother">Brother</option>
                  <option value="Sister">Sister</option>
                  <option value="Daughter-in-law">Daughter-in-law</option>
                  <option value="Son-in-law">Son-in-law</option>
                  <option value="Grandson">Grandson</option>
                  <option value="Granddaughter">Granddaughter</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingFamilyIndex(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={familyEditLoading}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-xl shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  {familyEditLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" /> Save Changes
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

      {/* CONFIRM DELETE GRIEVANCE MODAL FOR CITIZENS */}
      {grievanceToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-5">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-full shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete Grievance Ticket?</h3>
                <p className="text-xs text-slate-500 leading-relaxed flex items-center flex-wrap gap-1">
                  <span>Are you sure you want to withdraw and delete grievance ticket</span>
                  <span className="badge-grievance-id">#{grievanceToDelete.ticketNumber}</span>?
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between items-center text-[11px]">
                <span className="font-bold text-slate-500 uppercase tracking-wider">Category</span>
                <span className="font-semibold text-slate-800">{grievanceToDelete.category}</span>
              </div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="font-bold text-slate-500 uppercase tracking-wider">Current Status</span>
                <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] border ${
                  grievanceToDelete.status === "Pending"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-rose-50 text-rose-800 border-rose-200"
                }`}>
                  {grievanceToDelete.status} {grievanceToDelete.status === "Pending" ? "(Unprocessed)" : "(Rejected by Officer)"}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <span className="block font-bold text-slate-500 uppercase tracking-wider text-[10px] mb-0.5">Complaint Content</span>
                <p className="text-slate-700 italic line-clamp-3">"{grievanceToDelete.message}"</p>
              </div>
            </div>

            <div className={`p-3 border rounded-xl text-xs space-y-1 ${
              grievanceToDelete.status === "Rejected"
                ? "bg-rose-50 border-rose-200 text-rose-900"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}>
              <p className={`font-bold flex items-center gap-1.5 ${
                grievanceToDelete.status === "Rejected" ? "text-rose-900" : "text-amber-900"
              }`}>
                <AlertTriangle className={`w-4 h-4 shrink-0 ${
                  grievanceToDelete.status === "Rejected" ? "text-rose-600" : "text-amber-600"
                }`} />
                Permanent Action
              </p>
              <p className={`text-[11px] leading-relaxed ${
                grievanceToDelete.status === "Rejected" ? "text-rose-800/90" : "text-amber-800/90"
              }`}>
                {grievanceToDelete.status === "Rejected"
                  ? "This grievance ticket was rejected by the officer. Deleting it will permanently remove it from your filed grievance records."
                  : "This ticket has not yet been processed or updated by your Area Officer. Deleting it will immediately withdraw and remove it from the officer's queue."}
              </p>
            </div>

            <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setGrievanceToDelete(null)}
                disabled={deletingGrv}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCustomerGrievance}
                disabled={deletingGrv}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {deletingGrv ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Deleting Ticket...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Yes, Delete Ticket</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE DISTRIBUTION RECORD MODAL OVERLAY */}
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
                  Are you sure you want to delete this distribution record for the cycle <strong className="text-slate-800">{distributionToDelete.month} {distributionToDelete.year}</strong> (Voucher: <span className="font-mono text-slate-800 font-semibold">{distributionToDelete.receiptNumber}</span>)?
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                Permanent Action Warning
              </p>
              <p className="text-[11px] text-rose-700/90 leading-relaxed">
                This operation is permanent. The distribution receipt and history will be deleted immediately from your portal database.
              </p>
            </div>

            <div className="flex justify-end items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDistributionToDelete(null)}
                disabled={deletingDistribution}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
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
                    Confirm Delete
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
