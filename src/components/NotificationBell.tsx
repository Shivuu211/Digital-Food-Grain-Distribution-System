import React, { useState, useRef, useEffect } from "react";
import { 
  Bell, 
  BellRing, 
  Check, 
  CheckCheck, 
  X, 
  Info, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Trash2,
  ExternalLink
} from "lucide-react";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  createdAt?: string | number;
  type: "info" | "success" | "warning" | "alert";
  read: boolean;
  targetTab?: string;
  actionLabel?: string;
}

interface NotificationBellProps {
  notifications: NotificationItem[];
  onMarkAsRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onNavigateTab?: (tab: string) => void;
}

export default function NotificationBell({
  notifications,
  onMarkAsRead,
  onMarkAllRead,
  onClearAll,
  onNavigateTab,
}: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const dropdownRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredNotifications = notifications
    .filter((n) => {
      if (filter === "unread") return !n.read;
      return true;
    })
    .sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (timeB !== timeA) {
        return timeB - timeA;
      }
      if (!a.read && b.read) return -1;
      if (a.read && !b.read) return 1;
      return 0;
    });

  const getIcon = (type: NotificationItem["type"]) => {
    switch (type) {
      case "success":
        return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
      case "warning":
        return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
      case "alert":
        return <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />;
      case "info":
      default:
        return <Info className="w-4 h-4 text-blue-600 shrink-0" />;
    }
  };

  const getBadgeColor = (type: NotificationItem["type"]) => {
    switch (type) {
      case "success":
        return "bg-emerald-50 text-emerald-800 border-emerald-200";
      case "warning":
        return "bg-amber-50 text-amber-800 border-amber-200";
      case "alert":
        return "bg-rose-50 text-rose-800 border-rose-200";
      case "info":
      default:
        return "bg-blue-50 text-blue-800 border-blue-200";
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-slate-600 hover:text-blue-900 hover:bg-slate-100 rounded-xl transition-all duration-150 cursor-pointer focus:outline-none"
        title="Notifications"
        aria-label="Open notifications"
      >
        {unreadCount > 0 ? (
          <BellRing className="w-5 h-5 text-blue-900 animate-pulse" />
        ) : (
          <Bell className="w-5 h-5" />
        )}

        {/* Badge counter */}
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4.5 w-4.5 bg-amber-500 text-slate-950 font-extrabold text-[10px] items-center justify-center shadow-xs">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          </span>
        )}
      </button>

      {/* Popover Dropdown Panel */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          {/* Header */}
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-400" />
              <h3 className="font-bold text-sm tracking-tight">Notifications</h3>
              {unreadCount > 0 && (
                <span className="bg-amber-400 text-slate-950 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-[11px] font-semibold text-blue-300 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-100 text-xs">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  filter === "all"
                    ? "bg-blue-900 text-white"
                    : "text-slate-600 hover:bg-slate-200"
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("unread")}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  filter === "unread"
                    ? "bg-blue-900 text-white"
                    : "text-slate-600 hover:bg-slate-200"
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-[11px] text-slate-400 hover:text-rose-600 flex items-center gap-1 cursor-pointer transition-colors font-medium"
              >
                <Trash2 className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>

          {/* Notification List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <Bell className="w-8 h-8 mx-auto text-slate-300 opacity-60" />
                <p className="text-xs font-medium">No notifications to show</p>
              </div>
            ) : (
              filteredNotifications.map((notification) => (
                <div
                  key={notification.id}
                  onClick={() => {
                    if (!notification.read) onMarkAsRead(notification.id);
                  }}
                  className={`p-3.5 transition-colors flex gap-3 items-start relative group cursor-pointer ${
                    !notification.read
                      ? "bg-blue-50/50 hover:bg-blue-50"
                      : "bg-white hover:bg-slate-50"
                  }`}
                >
                  {/* Unread dot indicator */}
                  {!notification.read && (
                    <span className="absolute left-1.5 top-4 w-2 h-2 rounded-full bg-blue-600" />
                  )}

                  <div className={`p-1.5 rounded-lg border shrink-0 mt-0.5 ${getBadgeColor(notification.type)}`}>
                    {getIcon(notification.type)}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className={`text-xs font-bold truncate ${!notification.read ? "text-slate-900" : "text-slate-700"}`}>
                        {notification.title}
                      </h4>
                      <span className="text-[10px] text-slate-400 shrink-0 font-medium flex items-center gap-0.5">
                        <Clock className="w-3 h-3" />
                        {notification.timestamp}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-snug break-words">
                      {notification.message}
                    </p>

                    {notification.targetTab && onNavigateTab && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!notification.read) onMarkAsRead(notification.id);
                          onNavigateTab(notification.targetTab!);
                          setIsOpen(false);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-900 hover:text-blue-700 pt-1 cursor-pointer"
                      >
                        {notification.actionLabel || "View details"}
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {!notification.read && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkAsRead(notification.id);
                      }}
                      className="text-slate-300 hover:text-blue-900 opacity-0 group-hover:opacity-100 p-1 transition-opacity cursor-pointer shrink-0"
                      title="Mark as read"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2 bg-slate-50 border-t border-slate-100 text-center">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
              Public Ration Distribution Notification Service
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
