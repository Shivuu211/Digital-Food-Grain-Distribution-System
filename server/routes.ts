import { Router, Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { db, Customer, AreaOfficer, RationDistribution, Schedule, formatReceiptDate } from "./db";
import { addSSEClient, removeSSEClient, broadcastEvent } from "./events";

export const routes = Router();
const JWT_SECRET = process.env.JWT_SECRET || "supersecretkeyforgraindistribution";

// Authenticated Request Interface
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: "customer" | "officer" | "admin";
  };
}

// JWT Authentication Middleware
export function authenticateJWT(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.split(" ")[1];
    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (err) {
        return res.status(403).json({ error: "Invalid or expired token" });
      }
      (req as AuthenticatedRequest).user = user as any;
      next();
    });
  } else {
    res.status(401).json({ error: "Authorization header missing" });
  }
}

// Role Authorization Middleware
export function authorizeRole(roles: Array<"customer" | "officer" | "admin">) {
  return (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.user || !roles.includes(authReq.user.role)) {
      return res.status(403).json({ error: "Access denied: insufficient permissions" });
    }
    next();
  };
}

// ==========================================
// REAL-TIME SERVER-SENT EVENTS (SSE) (/api/events)
// ==========================================
routes.get("/events", (req: Request, res: Response) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
  });

  // Initial connection acknowledgement
  res.write(`data: ${JSON.stringify({ type: "CONNECTED", timestamp: new Date().toISOString() })}\n\n`);

  addSSEClient(res);

  // 15-second heartbeat to maintain alive TCP stream across proxies
  const keepAlive = setInterval(() => {
    try {
      res.write(": keepalive\n\n");
    } catch (e) {
      clearInterval(keepAlive);
    }
  }, 15000);

  req.on("close", () => {
    clearInterval(keepAlive);
    removeSSEClient(res);
  });
});

// ==========================================
// 1. AUTHENTICATION ROUTES (/api/auth)
// ==========================================

routes.post("/auth/customer/login", (req, res) => {
  const identifier = (req.body.bplCardNumber || req.body.email || req.body.username || "").trim();
  const { password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: "BPL card number or email, and password are required" });
  }

  let customer = db.getCustomerByCardNumber(identifier);
  if (!customer) {
    const all = db.getCustomers();
    customer = all.find(
      (c) =>
        (c.email && c.email.toLowerCase() === identifier.toLowerCase()) ||
        (identifier.toLowerCase() === "customer1@gmail.com" && c.id === "cust-1")
    );
  }

  if (!customer) {
    return res.status(401).json({ error: "Invalid BPL Card Number or Password" });
  }

  const isPasswordValid = bcrypt.compareSync(password, customer.passwordHash);
  if (!isPasswordValid) {
    return res.status(401).json({ error: "Invalid BPL Card Number or Password" });
  }

  if (!customer.isActive) {
    return res.status(403).json({ error: "Your BPL card is inactive. Please contact your area officer." });
  }

  const token = jwt.sign({ id: customer.id, role: "customer" }, JWT_SECRET, { expiresIn: "1d" });
  
  // Exclude password hash from response
  const { passwordHash, ...userProfile } = customer;
  res.json({ token, user: { ...userProfile, role: "customer" } });
});

routes.get("/auth/officers", (req, res) => {
  const officers = db.getOfficers().map(({ passwordHash, ...off }) => off);
  res.json(officers);
});

routes.post("/auth/customer/register", (req, res) => {
  const {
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
    familyMembersCount,
    username,
    password,
    areaOfficerId: requestedOfficerId,
  } = req.body;

  if (!name || !bplCardNumber || !aadhaarNumber || !phone || !username || !password) {
    return res.status(400).json({ error: "Name, BPL Card Number, Aadhaar Number, Mobile Number, Username, and Password are required" });
  }

  if (!/^\d{10}$/.test(phone)) {
    return res.status(400).json({ error: "Mobile number must be exactly 10 digits." });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters long." });
  }
  if (!/\d/.test(password)) {
    return res.status(400).json({ error: "Password must contain at least one numerical digit (0-9)." });
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return res.status(400).json({ error: "Password must contain at least one special character (!@#$%^&* etc.)." });
  }

  const existingCustomer = db.getCustomerByCardNumber(bplCardNumber);
  if (existingCustomer) {
    return res.status(400).json({ error: "BPL card number is already registered" });
  }

  // Find area officer for this customer
  const officers = db.getOfficers();

  let areaOfficerId = "officer-1"; // default fallback
  if (requestedOfficerId && officers.some((o) => o.id === requestedOfficerId)) {
    areaOfficerId = requestedOfficerId;
  } else if ((district || village || address) && officers.length > 0) {
    const dLower = (district || "").toLowerCase().trim();
    const vLower = (village || "").toLowerCase().trim();
    const aLower = (address || "").toLowerCase().trim();

    const matchingOfficer = officers.find(
      (o) =>
        (o.district && dLower && (o.district.toLowerCase().includes(dLower) || dLower.includes(o.district.toLowerCase()))) ||
        (o.locality && vLower && (o.locality.toLowerCase().includes(vLower) || vLower.includes(o.locality.toLowerCase()))) ||
        (o.locality && aLower && aLower.includes(o.locality.toLowerCase()))
    );
    if (matchingOfficer) {
      areaOfficerId = matchingOfficer.id;
    } else {
      areaOfficerId = officers[0].id;
    }
  } else if (officers.length > 0) {
    areaOfficerId = officers[0].id;
  }

  // Create family members list
  const count = Math.max(1, Number(familyMembersCount) || 1);
  const familyMembers = [];
  for (let i = 0; i < count; i++) {
    familyMembers.push({
      name: i === 0 ? (familyHeadName || name) : `Member ${i + 1}`,
      age: i === 0 ? 40 : 20,
      relation: i === 0 ? "Self / Head" : "Dependent",
    });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const newCustomer = db.createCustomer({
    bplCardNumber,
    name,
    email: email || "",
    passwordHash,
    phone,
    address: address || "",
    areaOfficerId,
    familyMembers,
    rationAllotment: { rice: 5, wheat: 3, fingerMillet: 4 },
    isActive: true,
    aadhaarNumber,
    dob: dob || "",
    gender: gender || "",
    district: district || "",
    taluk: taluk || "",
    village: village || "",
    pinCode: pinCode || "",
    familyHeadName: familyHeadName || "",
    username: username || "",
  });

  const { passwordHash: _, ...cleanProfile } = newCustomer;
  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "customers",
    action: "CREATE",
    id: newCustomer.id,
  });
  res.status(201).json({ message: "Registration successful", customer: cleanProfile });
});

routes.post("/auth/officer/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const officer = db.getOfficerByEmail(email);
  if (!officer) {
    return res.status(401).json({ error: "Invalid Email or Password" });
  }

  const isPasswordValid = bcrypt.compareSync(password, officer.passwordHash);
  if (!isPasswordValid) {
    return res.status(401).json({ error: "Invalid Email or Password" });
  }

  if (!officer.isActive) {
    return res.status(403).json({ error: "Your account is deactivated. Please contact administrator." });
  }

  const token = jwt.sign({ id: officer.id, role: "officer" }, JWT_SECRET, { expiresIn: "1d" });
  const { passwordHash, ...userProfile } = officer;
  res.json({ token, user: { ...userProfile, role: "officer" } });
});

routes.post("/auth/admin/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const admin = db.getAdminByEmail(email);
  if (!admin) {
    return res.status(401).json({ error: "Invalid Email or Password" });
  }

  const isPasswordValid = bcrypt.compareSync(password, admin.passwordHash);
  if (!isPasswordValid) {
    return res.status(401).json({ error: "Invalid Email or Password" });
  }

  const token = jwt.sign({ id: admin.id, role: "admin" }, JWT_SECRET, { expiresIn: "1d" });
  const { passwordHash, ...userProfile } = admin;
  res.json({ token, user: { ...userProfile, role: "admin" } });
});

routes.post("/auth/logout", (req, res) => {
  res.json({ message: "Successfully logged out" });
});

// ==========================================
// 2. CUSTOMER ROUTES (/api/customer)
// ==========================================

// Helper to automatically resolve and sync customer's area officer based on address/village
function getCustomerOfficerAndSync(customer: any) {
  // Respect the assigned areaOfficerId instead of overriding it automatically on read requests.
  // This prevents the system from resetting manually chosen officers.
  return db.getOfficerById(customer.areaOfficerId) || db.getOfficers()[0];
}

routes.get("/customer/profile", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customer = db.getCustomerById(req.user!.id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const officer = getCustomerOfficerAndSync(customer);
  const { passwordHash, ...profile } = customer;

  res.json({
    ...profile,
    areaOfficerName: officer ? officer.name : "Unassigned",
    areaOfficerLocality: officer ? officer.locality : "Unknown",
  });
});

routes.get("/officer/profile", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officer = db.getOfficerById(req.user!.id);
  if (!officer) {
    return res.status(404).json({ error: "Officer not found" });
  }
  const { passwordHash, ...profile } = officer;
  res.json(profile);
});

routes.get("/admin/profile", authenticateJWT, authorizeRole(["admin"]), (req: any, res) => {
  const admin = db.getAdminById(req.user!.id);
  if (!admin) {
    return res.json({ id: req.user!.id, name: req.user!.name || "System Admin", username: req.user!.username || "admin" });
  }
  const { passwordHash, ...profile } = admin;
  res.json(profile);
});

routes.post("/customer/profile/update", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const {
    name,
    email,
    phone,
    address,
    aadhaarNumber,
    dob,
    gender,
    district,
    taluk,
    village,
    pinCode,
    familyHeadName,
    familyMembers,
  } = req.body;

  const existingCustomer = db.getCustomerById(customerId);
  if (!existingCustomer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  if (name && name.trim().length < 2) {
    return res.status(400).json({ error: "Name must be at least 2 characters long" });
  }
  if (phone && !/^\d{10}$/.test(phone)) {
    return res.status(400).json({ error: "Phone number must be exactly 10 digits" });
  }
  if (aadhaarNumber && !/^\d{12}$/.test(aadhaarNumber)) {
    return res.status(400).json({ error: "Aadhaar number must be exactly 12 digits" });
  }
  if (pinCode && !/^\d{6}$/.test(pinCode)) {
    return res.status(400).json({ error: "PIN code must be exactly 6 digits" });
  }

  const updatedCustomer = db.updateCustomer(customerId, {
    name,
    email,
    phone,
    address,
    aadhaarNumber,
    dob,
    gender,
    district,
    taluk,
    village,
    pinCode,
    familyHeadName,
    // familyMembers is excluded - customers must request officers to add family members
  });

  if (!updatedCustomer) {
    return res.status(500).json({ error: "Failed to update profile" });
  }

  const officer = getCustomerOfficerAndSync(updatedCustomer);
  const { passwordHash, ...profile } = updatedCustomer;

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "customers",
    action: "UPDATE",
    id: customerId,
  });

  res.json({
    ...profile,
    areaOfficerName: officer ? officer.name : "Unassigned",
    areaOfficerLocality: officer ? officer.locality : "Unknown",
  });
});

routes.put("/customer/family-members/:index", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const index = parseInt(req.params.index, 10);
  const { name, age, relation } = req.body;

  if (isNaN(index)) {
    return res.status(400).json({ error: "Invalid family member index" });
  }

  const customer = db.getCustomerById(customerId);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const familyMembers = customer.familyMembers || [];
  if (index < 0 || index >= familyMembers.length) {
    return res.status(400).json({ error: "Family member index out of bounds" });
  }

  if (!name || typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "Family member name is required" });
  }

  const parsedAge = Number(age);
  if (isNaN(parsedAge) || parsedAge <= 0 || parsedAge > 120) {
    return res.status(400).json({ error: "Valid age between 1 and 120 is required" });
  }

  if (!relation || typeof relation !== "string" || !relation.trim()) {
    return res.status(400).json({ error: "Relation is required" });
  }

  const updatedMembers = [...familyMembers];
  updatedMembers[index] = {
    name: name.trim(),
    age: parsedAge,
    relation: relation.trim(),
  };

  const updatedCustomer = db.updateCustomer(customerId, {
    familyMembers: updatedMembers,
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "customers",
    action: "UPDATE",
    id: customerId,
  });

  res.json({
    message: "Family member details updated successfully",
    familyMembers: updatedCustomer?.familyMembers,
  });
});

routes.put("/customer/family-members", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const { familyMembers } = req.body;

  if (!Array.isArray(familyMembers)) {
    return res.status(400).json({ error: "familyMembers must be an array" });
  }

  const customer = db.getCustomerById(customerId);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const cleaned: { name: string; age: number; relation: string }[] = [];
  for (let i = 0; i < familyMembers.length; i++) {
    const fm = familyMembers[i];
    if (!fm.name || typeof fm.name !== "string" || !fm.name.trim()) {
      return res.status(400).json({ error: `Member #${i + 1} name is required` });
    }
    const ageNum = Number(fm.age);
    if (isNaN(ageNum) || ageNum <= 0 || ageNum > 120) {
      return res.status(400).json({ error: `Member #${i + 1} age must be between 1 and 120` });
    }
    if (!fm.relation || typeof fm.relation !== "string" || !fm.relation.trim()) {
      return res.status(400).json({ error: `Member #${i + 1} relation is required` });
    }
    cleaned.push({
      name: fm.name.trim(),
      age: ageNum,
      relation: fm.relation.trim(),
    });
  }

  const updatedCustomer = db.updateCustomer(customerId, {
    familyMembers: cleaned,
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "customers",
    action: "UPDATE",
    id: customerId,
  });

  res.json({
    message: "Family members list updated successfully",
    familyMembers: updatedCustomer?.familyMembers,
  });
});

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

routes.get("/customer/ration-history", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const history = db.getDistributionsByCustomer(req.user!.id);
  // Sort history with latest year, month and date first
  res.json(sortDistributionsRecentFirst(history));
});

routes.get("/customer/next-schedule", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customer = db.getCustomerById(req.user!.id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const officer = getCustomerOfficerAndSync(customer);
  let schedules = db.getSchedulesByOfficer(customer.areaOfficerId);

  // Fallback: search schedules matching customer's district if no officer-assigned schedules exist
  if (schedules.length === 0) {
    const allS = db.getSchedules();
    const userDistrict = (customer.district || "").toLowerCase();
    schedules = allS.filter((s) => {
      const sOfficer = db.getOfficerById(s.areaOfficerId);
      return Boolean(sOfficer && sOfficer.district && userDistrict.includes(sOfficer.district.toLowerCase()));
    });
  }

  // Return active schedule if available, else closest schedule
  const activeSched = schedules.find((s) => s.status === "Active");
  const sortedSchedules = schedules.sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
  res.json(activeSched || sortedSchedules[0] || null);
});

routes.get("/customer/all-schedules", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customer = db.getCustomerById(req.user!.id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const officer = getCustomerOfficerAndSync(customer);
  let schedules = db.getSchedulesByOfficer(customer.areaOfficerId);

  // Fallback: search schedules matching customer's district if no officer-assigned schedules exist
  if (schedules.length === 0) {
    const allS = db.getSchedules();
    const userDistrict = (customer.district || "").toLowerCase();
    schedules = allS.filter((s) => {
      const sOfficer = db.getOfficerById(s.areaOfficerId);
      return Boolean(sOfficer && sOfficer.district && userDistrict.includes(sOfficer.district.toLowerCase()));
    });
  }

  res.json(schedules.sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate)));
});

routes.get("/customer/warehouse-availability", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customer = db.getCustomerById(req.user!.id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const officer = db.getOfficerById(customer.areaOfficerId);
  if (!officer) {
    return res.status(404).json({ error: "Area officer/warehouse not found" });
  }

  res.json({
    locality: officer.locality,
    district: officer.district,
    godownStock: officer.godownStock,
  });
});

routes.get("/customer/receipt/:distributionId", authenticateJWT, authorizeRole(["customer", "officer", "admin"]), (req: any, res) => {
  const { distributionId } = req.params;
  const dist = db.getDistributionById(distributionId);
  if (!dist) {
    return res.status(404).json({ error: "Distribution receipt not found" });
  }

  // If customer role, ensure they only access their own distribution receipt
  if (req.user!.role === "customer" && dist.customerId !== req.user!.id) {
    return res.status(403).json({ error: "Access denied to this receipt" });
  }

  const cust = db.getCustomerById(dist.customerId);
  const officer = db.getOfficerById(dist.areaOfficerId);
  const schedule = db.getSchedulesByOfficer(dist.areaOfficerId)[0];

  const receiptObj = {
    receiptNumber: dist.receiptNumber,
    distributedDate: dist.distributedDate,
    dateFormatted: formatReceiptDate(dist.distributedDate),
    month: dist.month,
    year: dist.year,
    status: dist.status,
    items: dist.items,
    customer: cust ? {
      name: cust.name,
      bplCardNumber: cust.bplCardNumber,
      phone: cust.phone,
      address: cust.address,
      familyMembersCount: cust.familyMembers?.length || 1,
      familyMembers: cust.familyMembers,
    } : null,
    officer: officer ? {
      name: officer.name,
      locality: officer.locality,
      phone: officer.phone,
    } : null,
  };

  res.json({
    distribution: dist,
    customer: cust ? {
      name: cust.name,
      bplCardNumber: cust.bplCardNumber,
      familyMembers: cust.familyMembers,
      phone: cust.phone,
      address: cust.address,
    } : null,
    officer: officer ? {
      name: officer.name,
      locality: officer.locality,
      phone: officer.phone,
    } : null,
    schedule: schedule || null,
    receipt: receiptObj,
  });
});

routes.post("/customer/family-member-request", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const { name, age, relation, aadhaarNumber, reason } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: "Member name is required" });
  }
  if (!age || Number(age) <= 0) {
    return res.status(400).json({ error: "Valid age is required" });
  }
  if (!relation || !relation.trim()) {
    return res.status(400).json({ error: "Relation is required" });
  }

  const customer = db.getCustomerById(customerId);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const request = db.createFamilyRequest({
    customerId,
    customerName: customer.name,
    bplCardNumber: customer.bplCardNumber,
    areaOfficerId: customer.areaOfficerId,
    member: {
      name: name.trim(),
      age: Number(age),
      relation: relation.trim(),
      aadhaarNumber: aadhaarNumber ? aadhaarNumber.trim() : undefined,
    },
    reason: reason ? reason.trim() : "",
    status: "pending",
    requestedAt: new Date().toISOString(),
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "familyRequests",
    action: "CREATE",
    id: request.id,
  });

  res.status(201).json({ message: "Family member request submitted to Area Officer", request });
});

routes.get("/customer/family-member-requests", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const requests = db.getFamilyRequestsByCustomer(customerId);
  res.json(requests.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)));
});

routes.post("/customer/drive-request", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const customer = db.getCustomerById(customerId);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const { scheduleId, preferredDate, preferredTimeSlot } = req.body;
  if (!scheduleId || !preferredDate) {
    return res.status(400).json({ error: "Schedule ID and preferred date are required" });
  }

  const schedules = db.getSchedules();
  const targetSched = schedules.find((s) => s.id === scheduleId);
  if (!targetSched) {
    return res.status(404).json({ error: "Selected drive schedule not found" });
  }

  const existingReqs = db.getDriveRequestsByCustomer(customerId);
  const activeReq = existingReqs.find(
    (r) => r.scheduleId === scheduleId && r.status !== "Cancelled" && r.status !== "Rejected"
  );
  if (activeReq) {
    return res.status(400).json({
      error: `You already have an active request for this drive (Status: ${activeReq.status}).`,
      request: activeReq,
    });
  }

  // Remove any previously cancelled or rejected request for this schedule so the fresh request takes over
  const previousCancelledReqs = existingReqs.filter(
    (r) => r.scheduleId === scheduleId && (r.status === "Cancelled" || r.status === "Rejected")
  );
  for (const prev of previousCancelledReqs) {
    db.deleteDriveRequest(prev.id);
  }

  const newReq = db.createDriveRequest({
    scheduleId: targetSched.id,
    scheduleMonth: targetSched.month,
    scheduleYear: targetSched.year,
    customerId: customer.id,
    customerName: customer.name,
    bplCardNumber: customer.bplCardNumber,
    areaOfficerId: customer.areaOfficerId,
    preferredDate,
    preferredTimeSlot: preferredTimeSlot || `${targetSched.startTime} - ${targetSched.endTime}`,
    status: "Pending",
    requestedAt: new Date().toISOString(),
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "driveRequests",
    action: "CREATE",
    id: newReq.id,
  });

  res.status(201).json({
    message: "Your drive attendance request has been submitted successfully to your Area Officer. You can attend the drive on your allotted date and timings.",
    request: newReq,
  });
});

routes.delete("/customer/drive-request/:requestId", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const { requestId } = req.params;
  const reqItem = db.getDriveRequestById(requestId);
  if (!reqItem || reqItem.customerId !== customerId) {
    return res.status(404).json({ error: "Drive request not found" });
  }
  db.deleteDriveRequest(requestId);

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "driveRequests",
    action: "DELETE",
    id: requestId,
  });

  res.json({ message: "Drive slot request removed successfully. You can now select a new slot and submit a request." });
});

routes.get("/customer/drive-requests", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const requests = db.getDriveRequestsByCustomer(customerId);
  res.json(requests.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)));
});

routes.put("/shared/customer/:customerId", authenticateJWT, authorizeRole(["officer", "admin"]), (req: any, res) => {
  const { customerId } = req.params;
  const {
    name,
    email,
    phone,
    address,
    bplCardNumber,
    familyMembers,
    rationAllotment,
    isActive,
  } = req.body;

  const existingCustomer = db.getCustomerById(customerId);
  if (!existingCustomer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  if (name && name.trim().length < 2) {
    return res.status(400).json({ error: "Name must be at least 2 characters long" });
  }
  if (phone && !/^\d{10}$/.test(phone)) {
    return res.status(400).json({ error: "Phone number must be exactly 10 digits" });
  }

  const updatedCustomer = db.updateCustomer(customerId, {
    name,
    email,
    phone,
    address,
    bplCardNumber,
    familyMembers: familyMembers !== undefined ? familyMembers : existingCustomer.familyMembers,
    rationAllotment: rationAllotment !== undefined ? rationAllotment : existingCustomer.rationAllotment,
    isActive: isActive !== undefined ? isActive : existingCustomer.isActive,
  });

  if (!updatedCustomer) {
    return res.status(500).json({ error: "Failed to update customer" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "customers",
    action: "UPDATE",
    id: customerId,
  });

  res.json({ message: "Customer updated successfully", customer: updatedCustomer });
});

// ==========================================
// 3. AREA OFFICER ROUTES (/api/officer)
// ==========================================

routes.get("/officer/customers", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const customers = db.getCustomersByOfficer(officerId);
  // Remove passwordHash
  const cleanCustomers = customers.map(({ passwordHash, ...c }) => c);
  res.json(cleanCustomers);
});

routes.delete("/officer/customers/:id", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { id } = req.params;

  const customer = db.getCustomerById(id);
  if (!customer) {
    return res.status(404).json({ error: "Customer record not found" });
  }

  // Verify authorization: customer belongs to officer's jurisdiction
  const officerCustomers = db.getCustomersByOfficer(officerId);
  const isAuthorized = officerCustomers.some((c) => c.id === id) || customer.areaOfficerId === officerId;

  if (!isAuthorized) {
    return res.status(403).json({ error: "Unauthorized: Customer does not belong to your assigned area" });
  }

  const deleted = db.deleteCustomer(id);
  if (!deleted) {
    return res.status(500).json({ error: "Failed to delete customer record" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "customers",
    action: "DELETE",
    id,
  });

  res.json({ message: "Customer deleted successfully", customerId: id });
});

routes.get("/officer/distribution-list", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const distributions = db.getDistributionsByOfficer(officerId);
  
  // Attach customer details for each distribution
  const enrichedDistributions = distributions.map((dist) => {
    const cust = db.getCustomerById(dist.customerId);
    return {
      ...dist,
      customerName: cust ? cust.name : "Unknown",
      bplCardNumber: cust ? cust.bplCardNumber : "N/A",
    };
  });

  res.json(sortDistributionsRecentFirst(enrichedDistributions));
});

routes.delete("/officer/distributions/:id", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { id } = req.params;

  const distribution = db.getDistributionById(id);
  if (!distribution) {
    return res.status(404).json({ error: "Distribution record not found" });
  }

  // Ensure this distribution belongs to this officer's area
  if (distribution.areaOfficerId !== officerId) {
    return res.status(403).json({ error: "You are not authorized to delete this distribution record" });
  }

  const success = db.deleteDistribution(id);
  if (!success) {
    return res.status(500).json({ error: "Failed to delete distribution record" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "distributions",
    action: "DELETE",
    id,
  });

  res.json({ message: "Distribution record deleted successfully", id });
});

routes.delete("/customer/distributions/:id", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const { id } = req.params;

  const distribution = db.getDistributionById(id);
  if (!distribution) {
    return res.status(404).json({ error: "Distribution record not found" });
  }

  // Ensure this distribution belongs to this customer
  if (distribution.customerId !== customerId) {
    return res.status(403).json({ error: "You are not authorized to delete this distribution record" });
  }

  const success = db.deleteDistribution(id);
  if (!success) {
    return res.status(500).json({ error: "Failed to delete distribution record" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "distributions",
    action: "DELETE",
    id,
  });

  res.json({ message: "Distribution record deleted successfully", id });
});

routes.post("/officer/distribute/:customerId", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { customerId } = req.params;
  const { month, year, distributionId } = req.body; // option to mark a specific one, or create new

  const customer = db.getCustomerById(customerId);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  if (customer.areaOfficerId !== officerId) {
    return res.status(403).json({ error: "Customer is not assigned to your area" });
  }

  const officer = db.getOfficerById(officerId)!;

  // Calculate items distributed
  const familySize = customer.familyMembers?.length || 1;
  let itemsNeeded = {
    rice: customer.rationAllotment.rice * familySize,
    wheat: customer.rationAllotment.wheat * familySize,
    fingerMillet: customer.rationAllotment.fingerMillet * familySize,
  };

  let distribution: RationDistribution | null = null;

  if (distributionId) {
    distribution = db.getDistributionById(distributionId) || null;
    if (distribution) {
      if (distribution.status === "distributed") {
        return res.status(400).json({ error: "This ration has already been distributed" });
      }
      if (distribution.items) {
        itemsNeeded = distribution.items;
      }
    }
  }

  // Deduct stock from Godown
  const deductRes = db.deductOfficerStock(officerId, itemsNeeded);
  if (!deductRes.success) {
    return res.status(400).json({ error: deductRes.error });
  }

  if (distributionId && distribution) {
    db.updateDistributionStatus(distributionId, "distributed", new Date().toISOString(), false);
  } else {
    const targetMonth = month || "July";
    const targetYear = year || 2026;

    // Check if already distributed for this month/year
    const existing = db.getDistributionsByCustomer(customerId).find(
      (d) => d.month === targetMonth && d.year === targetYear && d.status === "distributed"
    );

    if (existing) {
      // Revert stock deduction if already distributed
      const off = db.getOfficerById(officerId);
      if (off && off.godownStock) {
        off.godownStock.rice = (off.godownStock.rice || 0) + itemsNeeded.rice;
        off.godownStock.wheat = (off.godownStock.wheat || 0) + itemsNeeded.wheat;
        off.godownStock.fingerMillet = (off.godownStock.fingerMillet || 0) + itemsNeeded.fingerMillet;
        db.save();
      }
      return res.status(400).json({ error: `Ration already distributed for ${targetMonth} ${targetYear}` });
    }

    distribution = db.createDistribution({
      customerId,
      areaOfficerId: officerId,
      distributedDate: new Date().toISOString(),
      month: targetMonth,
      year: targetYear,
      items: itemsNeeded,
      status: "distributed",
    });
  }

  const updatedOfficer = db.getOfficerById(officerId);

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "distributions",
    action: "CREATE",
    id: distribution?.id,
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "officers",
    action: "UPDATE",
    id: officerId,
  });

  res.json({
    message: "Ration distributed successfully and godown stock updated",
    distribution,
    remainingStock: updatedOfficer?.godownStock,
  });
});

routes.get("/officer/godown-stock", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officer = db.getOfficerById(req.user!.id);
  if (!officer) {
    return res.status(404).json({ error: "Officer not found" });
  }
  res.json(officer.godownStock);
});

routes.put("/officer/update-stock", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { rice, wheat, fingerMillet } = req.body;

  if (rice === undefined || wheat === undefined || fingerMillet === undefined) {
    return res.status(400).json({ error: "All stock quantities are required" });
  }

  const updated = db.updateOfficerStock(officerId, {
    rice: Number(rice),
    wheat: Number(wheat),
    fingerMillet: Number(fingerMillet),
  });

  if (!updated) {
    return res.status(404).json({ error: "Officer not found" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "officers",
    action: "UPDATE",
    id: officerId,
  });

  res.json({ message: "Godown stock updated successfully", godownStock: updated.godownStock });
});

routes.post("/officer/add-schedule", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { scheduledDate, endDate, startTime, endTime, locality, notes } = req.body;

  if (!scheduledDate || !startTime || !endTime || !locality) {
    return res.status(400).json({ error: "Date, times, and locality are required" });
  }

  const effectiveEndDate = endDate || scheduledDate;
  const dateObj = new Date(scheduledDate);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const month = months[dateObj.getMonth()];
  const year = dateObj.getFullYear();

  const newSchedule = db.createSchedule({
    areaOfficerId: officerId,
    scheduledDate,
    endDate: effectiveEndDate,
    startTime,
    endTime,
    locality,
    month,
    year,
    notes: notes || "",
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "schedules",
    action: "CREATE",
    id: newSchedule.id,
  });

  res.json({ message: "Drive schedule published successfully", schedule: newSchedule });
});

routes.get("/officer/schedules", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const schedules = db.getSchedulesByOfficer(req.user!.id);
  res.json(schedules.sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate)));
});

routes.delete("/officer/schedules/:scheduleId", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { scheduleId } = req.params;

  const deleted = db.deleteSchedule(scheduleId, officerId);
  if (!deleted) {
    return res.status(404).json({ error: "Schedule not found or unauthorized to delete" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "schedules",
    action: "DELETE",
    id: scheduleId,
  });

  res.json({ message: "Distribution drive schedule deleted successfully" });
});

routes.get("/officer/family-member-requests", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const requests = db.getFamilyRequestsByOfficer(officerId);
  res.json(requests.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)));
});

routes.post("/officer/family-member-requests/:requestId/approve", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { requestId } = req.params;
  const { officerNotes } = req.body;

  const requestItem = db.getFamilyRequestById(requestId);
  if (!requestItem) {
    return res.status(404).json({ error: "Request not found" });
  }

  if (requestItem.areaOfficerId !== officerId) {
    return res.status(403).json({ error: "You are not authorized to process this request" });
  }

  if (requestItem.status !== "pending") {
    return res.status(400).json({ error: `Request is already ${requestItem.status}` });
  }

  const updated = db.updateFamilyRequestStatus(requestId, "approved", officerNotes);

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "familyRequests",
    action: "UPDATE",
    id: requestId,
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "customers",
    action: "UPDATE",
  });

  res.json({ message: "Family member request approved and added to customer card successfully", request: updated });
});

routes.post("/officer/family-member-requests/:requestId/reject", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { requestId } = req.params;
  const { officerNotes } = req.body;

  const requestItem = db.getFamilyRequestById(requestId);
  if (!requestItem) {
    return res.status(404).json({ error: "Request not found" });
  }

  if (requestItem.areaOfficerId !== officerId) {
    return res.status(403).json({ error: "You are not authorized to process this request" });
  }

  if (requestItem.status !== "pending") {
    return res.status(400).json({ error: `Request is already ${requestItem.status}` });
  }

  const updated = db.updateFamilyRequestStatus(requestId, "rejected", officerNotes);

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "familyRequests",
    action: "UPDATE",
    id: requestId,
  });

  res.json({ message: "Family member request rejected", request: updated });
});

routes.delete("/officer/family-member-requests/:requestId", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { requestId } = req.params;

  const requestItem = db.getFamilyRequestById(requestId);
  if (!requestItem) {
    return res.status(404).json({ error: "Request not found" });
  }

  if (requestItem.areaOfficerId !== officerId) {
    return res.status(403).json({ error: "You are not authorized to delete this request" });
  }

  const success = db.deleteFamilyRequest(requestId);
  if (!success) {
    return res.status(500).json({ error: "Failed to delete family member request" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "familyRequests",
    action: "DELETE",
    id: requestId,
  });

  res.json({ message: "Family member request deleted successfully", requestId });
});

routes.get("/officer/drive-requests", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const requests = db.getDriveRequestsByOfficer(officerId);
  res.json(requests.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)));
});

routes.post("/officer/drive-requests/:requestId/status", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { requestId } = req.params;
  const { status, officerNotes } = req.body;

  if (!status || !["Pending", "Confirmed", "Ration Collected", "Cancelled", "Rejected"].includes(status)) {
    return res.status(400).json({ error: "Invalid status provided. Must be Pending, Confirmed, Ration Collected, Cancelled, or Rejected" });
  }

  const reqItem = db.getDriveRequestById(requestId);
  if (!reqItem) {
    return res.status(404).json({ error: "Drive request not found" });
  }

  if (reqItem.areaOfficerId !== officerId) {
    return res.status(403).json({ error: "You are not authorized to update this request" });
  }

  const effectiveNotes = (status === "Cancelled" || status === "Rejected") && !officerNotes
    ? "Slot request cancelled/rejected by Area Officer. You may select another slot and re-submit your request."
    : officerNotes;

  const updated = db.updateDriveRequestStatus(requestId, status, effectiveNotes);
  if ((updated as any)?.error) {
    return res.status(400).json({ error: (updated as any).error });
  }

  const updatedOfficer = db.getOfficerById(officerId);

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "driveRequests",
    action: "UPDATE",
    id: requestId,
  });

  if (status === "Ration Collected") {
    broadcastEvent({
      type: "DATA_CHANGED",
      entity: "distributions",
      action: "CREATE",
    });
    broadcastEvent({
      type: "DATA_CHANGED",
      entity: "officers",
      action: "UPDATE",
      id: officerId,
    });
  }

  res.json({
    message: `Customer drive attendance status updated to '${status}' successfully.`,
    request: updated,
    remainingStock: updatedOfficer?.godownStock,
  });
});

routes.delete("/officer/drive-requests/:requestId", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { requestId } = req.params;

  const reqItem = db.getDriveRequestById(requestId);
  if (!reqItem) {
    return res.status(404).json({ error: "Drive request not found" });
  }

  if (reqItem.areaOfficerId !== officerId) {
    return res.status(403).json({ error: "You are not authorized to delete this request" });
  }

  const success = db.deleteDriveRequest(requestId);
  if (!success) {
    return res.status(500).json({ error: "Failed to delete drive request" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "driveRequests",
    action: "DELETE",
    id: requestId,
  });

  res.json({ message: "Drive request deleted successfully", requestId });
});



// ==========================================
// 4. ADMIN ROUTES (/api/admin)
// ==========================================

routes.get("/admin/customers", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const customers = db.getCustomers();
  
  // Guarantee unique list of cardholders by bplCardNumber / id
  const seenCards = new Set<string>();
  const uniqueCustomers = customers.filter((c) => {
    const key = (c.bplCardNumber || c.id || "").trim().toLowerCase();
    if (!key || seenCards.has(key)) return false;
    seenCards.add(key);
    return true;
  });

  // Enrich with Area Officer Name
  const enriched = uniqueCustomers.map(({ passwordHash, ...cust }) => {
    const officer = db.getOfficerById(cust.areaOfficerId);
    return {
      ...cust,
      areaOfficerName: officer ? officer.name : "Unassigned",
      areaOfficerLocality: officer ? officer.locality : "Unknown",
    };
  });

  res.json(enriched);
});

routes.delete("/admin/customers/:id", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const { id } = req.params;
  const customer = db.getCustomerById(id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const deleted = db.deleteCustomer(id);
  if (!deleted) {
    return res.status(500).json({ error: "Failed to delete customer" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "customers",
    action: "DELETE",
    id,
  });

  res.json({ message: "Customer deleted successfully", customerId: id });
});

routes.get("/admin/officers", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const officers = db.getOfficers();
  
  // Enrich with customer counts
  const enriched = officers.map(({ passwordHash, ...off }) => {
    const customerCount = db.getCustomersByOfficer(off.id).length;
    return {
      ...off,
      customerCount,
    };
  });

  res.json(enriched);
});

routes.post("/admin/officers", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const { name, email, password, phone, locality, district, rice, wheat, fingerMillet } = req.body;
  if (!name || !email || !password || !locality || !district) {
    return res.status(400).json({ error: "Name, email, password, locality, and district are required" });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters long." });
  }
  if (!/\d/.test(password)) {
    return res.status(400).json({ error: "Password must contain at least one numerical digit (0-9)." });
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return res.status(400).json({ error: "Password must contain at least one special character (!@#$%^&* etc.)." });
  }

  if (phone && !/^\d{10}$/.test(phone)) {
    return res.status(400).json({ error: "Mobile number must be exactly 10 digits." });
  }

  const existingOfficer = db.getOfficerByEmail(email);
  if (existingOfficer) {
    return res.status(400).json({ error: "An officer with this email already exists" });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const newOfficer = db.createOfficer({
    name,
    email,
    passwordHash,
    phone: phone || "",
    locality,
    district,
    godownStock: {
      rice: Number(rice) || 0,
      wheat: Number(wheat) || 0,
      fingerMillet: Number(fingerMillet) || 0,
    },
    isActive: true,
  });

  const { passwordHash: _, ...cleanOfficer } = newOfficer;

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "officers",
    action: "CREATE",
    id: cleanOfficer.id,
  });

  res.status(201).json({ message: "Officer added successfully", officer: cleanOfficer });
});

routes.delete("/admin/officers/:id", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const { id } = req.params;
  const deleted = db.deleteOfficer(id);
  if (deleted) {
    broadcastEvent({
      type: "DATA_CHANGED",
      entity: "officers",
      action: "DELETE",
      id,
    });
    res.json({ message: "Officer deleted successfully" });
  } else {
    res.status(404).json({ error: "Officer not found" });
  }
});

routes.put("/admin/officers/:id", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const { id } = req.params;
  const { name, email, phone, locality, district, godownStock, isActive } = req.body;

  if (!name || !email || !locality || !district) {
    return res.status(400).json({ error: "Name, email, locality, and district are required." });
  }

  if (phone && !/^\d{10}$/.test(phone)) {
    return res.status(400).json({ error: "Mobile number must be exactly 10 digits." });
  }

  const updatedOfficer = db.updateOfficer(id, {
    name,
    email,
    phone: phone || "",
    locality,
    district,
    godownStock: {
      rice: Number(godownStock?.rice) || 0,
      wheat: Number(godownStock?.wheat) || 0,
      fingerMillet: Number(godownStock?.fingerMillet) || 0,
    },
    isActive: isActive !== undefined ? isActive : true,
  });

  if (!updatedOfficer) {
    return res.status(404).json({ error: "Officer not found" });
  }

  const { passwordHash: _, ...cleanOfficer } = updatedOfficer;

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "officers",
    action: "UPDATE",
    id,
  });

  res.json({ message: "Officer details updated successfully", officer: cleanOfficer });
});

routes.get("/admin/schedules", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const schedules = db.getSchedules();
  const enriched = schedules.map((sched) => {
    const officer = db.getOfficerById(sched.areaOfficerId);
    return {
      ...sched,
      areaOfficerName: officer ? officer.name : "Unknown Officer",
      officerLocality: officer ? officer.locality : "Unknown Locality",
    };
  });
  res.json(enriched.sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate)));
});

routes.get("/admin/distributions", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const distributions = db.getDistributions();
  
  const enriched = distributions.map((dist) => {
    const customer = db.getCustomerById(dist.customerId);
    const officer = db.getOfficerById(dist.areaOfficerId);
    return {
      ...dist,
      customerName: customer ? customer.name : "Unknown",
      bplCardNumber: customer ? customer.bplCardNumber : "N/A",
      areaOfficerName: officer ? officer.name : "Unknown",
      locality: officer ? officer.locality : "Unknown",
    };
  });

  res.json(sortDistributionsRecentFirst(enriched));
});

routes.get("/admin/stats", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const customers = db.getCustomers();
  const officers = db.getOfficers();
  const distributions = db.getDistributions();

  // Active distributions this month
  const currentMonthDistributions = distributions.filter(
    (d) => d.month === "June" && d.year === 2026 && d.status === "distributed"
  ).length;

  // Total Stock across godowns
  let totalStock = { rice: 0, wheat: 0, fingerMillet: 0 };
  officers.forEach((o) => {
    totalStock.rice += o.godownStock.rice;
    totalStock.wheat += o.godownStock.wheat;
    totalStock.fingerMillet += o.godownStock.fingerMillet;
  });

  res.json({
    totalCustomers: customers.length,
    totalOfficers: officers.length,
    thisMonthDistributions: currentMonthDistributions,
    totalGodownStock: totalStock.rice + totalStock.wheat + totalStock.fingerMillet,
    detailedStock: totalStock,
  });
});

routes.get("/admin/officer-stock", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const officers = db.getOfficers();
  const data = officers.map((o) => ({
    name: o.name,
    locality: o.locality,
    rice: o.godownStock.rice,
    wheat: o.godownStock.wheat,
    fingerMillet: o.godownStock.fingerMillet,
  }));
  res.json(data);
});

routes.post("/admin/seed", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  db.seedInitialData();
  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "all",
    action: "REFRESH",
  });
  res.json({ message: "Database re-seeded with initial sample data successfully" });
});

// ==========================================
// 5. BPL CARD APPLICATIONS ENDPOINTS
// ==========================================

routes.post("/bpl-applications/submit", (req, res) => {
  const {
    fullName,
    aadhaarNumber,
    phone,
    email,
    dob,
    gender,
    annualIncome,
    occupation,
    casteCategory,
    houseNo,
    street,
    district,
    taluk,
    village,
    pinCode,
    areaOfficerId,
    familyHeadName,
    familyMembers,
    documents,
    username,
    password,
  } = req.body;

  if (!fullName || !aadhaarNumber || !phone || !district) {
    return res.status(400).json({ error: "Full Name, Aadhaar Number, Phone Number, and District are required" });
  }

  if (!/^\d{10}$/.test(phone)) {
    return res.status(400).json({ error: "Mobile number must be exactly 10 digits." });
  }

  // Find or match Area Officer
  const officers = db.getOfficers();
  let assignedOfficerId = "officer-1";
  if (areaOfficerId && officers.some((o) => o.id === areaOfficerId)) {
    assignedOfficerId = areaOfficerId;
  } else if (district) {
    const matched = officers.find(
      (o) =>
        o.district.toLowerCase() === district.toLowerCase() ||
        o.locality.toLowerCase() === (village || "").toLowerCase()
    );
    if (matched) assignedOfficerId = matched.id;
    else if (officers.length > 0) assignedOfficerId = officers[0].id;
  }

  const generatedBplNumber = `BPL${Math.floor(10000000 + Math.random() * 90000000)}`;
  const refNumber = `BPL-APP-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

  const createdApp = db.createBPLApplication({
    applicationNumber: refNumber,
    bplCardNumber: generatedBplNumber,
    fullName,
    aadhaarNumber,
    phone,
    email: email || "",
    dob: dob || "",
    gender: gender || "",
    annualIncome: Number(annualIncome) || 75000,
    occupation: occupation || "",
    casteCategory: casteCategory || "General",
    houseNo: houseNo || "",
    street: street || "",
    district,
    taluk: taluk || "",
    village: village || "",
    pinCode: pinCode || "",
    areaOfficerId: assignedOfficerId,
    familyHeadName: familyHeadName || fullName,
    familyMembers: familyMembers || [{ name: fullName, relation: "Self / Head", age: 35 }],
    documents: documents || [],
    username: username || `user_${generatedBplNumber.toLowerCase()}`,
    status: "pending",
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "bplApplications",
    action: "CREATE",
    id: createdApp.id,
  });

  res.status(201).json({
    message: "BPL card application submitted successfully to Admin review queue",
    applicationNumber: refNumber,
    bplCardNumber: generatedBplNumber,
    application: createdApp,
  });
});

routes.get("/bpl-applications/track", (req, res) => {
  const query = (req.query.q as string || "").trim();
  if (!query) {
    return res.status(400).json({ error: "Please enter an Application Reference Number, BPL Card Number, or Aadhaar Number." });
  }

  const cleanQuery = query.toLowerCase().replace(/[-\s]/g, "");
  const apps = db.getBPLApplications();
  const customers = db.getCustomers();
  const officers = db.getOfficers();

  // Try finding in bplApplications
  const app = apps.find((a) => {
    const appNo = (a.applicationNumber || "").toLowerCase().replace(/[-\s]/g, "");
    const cardNo = (a.bplCardNumber || "").toLowerCase().replace(/[-\s]/g, "");
    const aadh = (a.aadhaarNumber || "").toLowerCase().replace(/[-\s]/g, "");
    const ph = (a.phone || "").toLowerCase().replace(/[-\s]/g, "");
    const em = (a.email || "").toLowerCase();

    return (
      appNo.includes(cleanQuery) ||
      cardNo.includes(cleanQuery) ||
      (aadh && aadh.includes(cleanQuery)) ||
      (ph && ph.includes(cleanQuery)) ||
      (em && em === query.toLowerCase())
    );
  });

  if (app) {
    const officer = officers.find((o) => o.id === app.areaOfficerId);
    const customer = customers.find((c) => c.bplCardNumber === app.bplCardNumber || c.id === app.customerId);

    return res.json({
      found: true,
      type: "application",
      application: {
        ...app,
        areaOfficerName: officer ? officer.name : "Area Rationing Officer",
        areaOfficerLocality: officer ? officer.locality : app.village || app.district,
        areaOfficerPhone: officer ? officer.phone : "1800-11-4000",
        customerActive: customer ? customer.isActive : app.status === "approved",
      },
    });
  }

  // Try finding in active customers
  const cust = customers.find((c) => {
    const cardNo = (c.bplCardNumber || "").toLowerCase().replace(/[-\s]/g, "");
    const aadh = (c.aadhaarNumber || "").toLowerCase().replace(/[-\s]/g, "");
    const ph = (c.phone || "").toLowerCase().replace(/[-\s]/g, "");
    return cardNo.includes(cleanQuery) || (aadh && aadh.includes(cleanQuery)) || (ph && ph.includes(cleanQuery));
  });

  if (cust) {
    const officer = officers.find((o) => o.id === cust.areaOfficerId);
    return res.json({
      found: true,
      type: "card",
      application: {
        id: `card-${cust.id}`,
        applicationNumber: `BPL-APP-${cust.bplCardNumber}`,
        bplCardNumber: cust.bplCardNumber,
        fullName: cust.name,
        aadhaarNumber: cust.aadhaarNumber || "",
        phone: cust.phone,
        email: cust.email || "",
        status: cust.isActive ? "approved" : "rejected",
        appliedAt: new Date(Date.now() - 30 * 86400000).toISOString(),
        reviewedAt: new Date().toISOString(),
        district: cust.district || "Bengaluru",
        village: cust.village || cust.address,
        areaOfficerId: cust.areaOfficerId,
        areaOfficerName: officer ? officer.name : "Area Officer",
        areaOfficerLocality: officer ? officer.locality : cust.district || "District Office",
        familyMembers: cust.familyMembers,
        customerActive: cust.isActive,
      },
    });
  }

  return res.status(404).json({ error: `No BPL Application or Card record found matching '${query}'.` });
});

routes.get("/customer/bpl-application", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const cust = db.getCustomerById(customerId);
  if (!cust) return res.status(404).json({ error: "Customer not found" });

  const apps = db.getBPLApplications();
  const app = apps.find((a) => a.bplCardNumber === cust.bplCardNumber || a.customerId === cust.id || (a.aadhaarNumber && a.aadhaarNumber === cust.aadhaarNumber));

  const officers = db.getOfficers();
  if (app) {
    const officer = officers.find((o) => o.id === app.areaOfficerId);
    return res.json({
      ...app,
      areaOfficerName: officer ? officer.name : "Area Rationing Officer",
      areaOfficerLocality: officer ? officer.locality : app.village || app.district,
    });
  } else {
    const officer = officers.find((o) => o.id === cust.areaOfficerId);
    return res.json({
      id: `app-cust-${cust.id}`,
      applicationNumber: `BPL-APP-2026-${cust.bplCardNumber.replace(/D/g, "").slice(-5) || "88120"}`,
      bplCardNumber: cust.bplCardNumber,
      fullName: cust.name,
      aadhaarNumber: cust.aadhaarNumber || "",
      phone: cust.phone,
      email: cust.email || "",
      status: cust.isActive ? "approved" : "pending",
      appliedAt: new Date(Date.now() - 15 * 86400000).toISOString(),
      reviewedAt: cust.isActive ? new Date().toISOString() : undefined,
      district: cust.district || "District Headquarters",
      areaOfficerName: officer ? officer.name : "Area Officer",
      areaOfficerLocality: officer ? officer.locality : "District Office",
      familyMembers: cust.familyMembers,
    });
  }
});

routes.get("/admin/bpl-applications", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const apps = db.getBPLApplications();
  const officers = db.getOfficers();

  const enriched = apps.map((app) => {
    const officer = officers.find((o) => o.id === app.areaOfficerId);
    return {
      ...app,
      areaOfficerName: officer ? officer.name : "Unassigned",
      areaOfficerLocality: officer ? officer.locality : "N/A",
    };
  });

  res.json(enriched.sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime()));
});

routes.put("/admin/bpl-applications/:id/status", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const { id } = req.params;
  const { status, rejectionReason, officerNotes } = req.body;

  if (!status || (status !== "approved" && status !== "rejected")) {
    return res.status(400).json({ error: "Status must be either 'approved' or 'rejected'" });
  }

  const updatedApp = db.updateBPLApplicationStatus(id, status, rejectionReason, officerNotes);

  if (!updatedApp) {
    return res.status(404).json({ error: "BPL application not found" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "bplApplications",
    action: "UPDATE",
    id,
  });

  if (status === "approved") {
    broadcastEvent({
      type: "DATA_CHANGED",
      entity: "customers",
      action: "CREATE",
    });
  }

  res.json({
    message: `Application ${updatedApp.applicationNumber} has been ${status} successfully.`,
    application: updatedApp,
  });
});

routes.delete("/admin/bpl-applications/:id", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const { id } = req.params;
  const deleted = db.deleteBPLApplication(id);
  if (!deleted) {
    return res.status(404).json({ error: "BPL application record not found" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "bplApplications",
    action: "DELETE",
    id,
  });

  res.json({ message: "BPL application deleted successfully" });
});

routes.get("/officer/bpl-applications", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const apps = db.getBPLApplications().filter((a) => a.areaOfficerId === officerId);
  res.json(apps.sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime()));
});

// ==========================================
// GRIEVANCES & COMPLAINTS ROUTES
// ==========================================

// Public officers list for grievance dropdowns
routes.get("/public/officers", (req, res) => {
  const officers = db.getOfficers().map(({ passwordHash, godownStock, ...off }) => ({
    id: off.id,
    name: off.name,
    locality: off.locality,
    district: off.district,
    email: off.email,
    phone: off.phone,
  }));
  res.json(officers);
});

// Submit a grievance ticket
routes.post("/public/grievances", (req, res) => {
  const { citizenName, rationCardNo, email, phone, officerId, category, message } = req.body;
  if (!citizenName || !officerId || !message) {
    return res.status(400).json({ error: "Name, assigned area officer, and complaint message are required." });
  }

  // Enforce email only for general public complaints (without BPL card number)
  if (!rationCardNo && !email) {
    return res.status(400).json({ error: "Name, email, assigned area officer, and complaint message are required." });
  }

  const grievance = db.addGrievance({
    citizenName,
    rationCardNo: rationCardNo || "N/A",
    email: email || "",
    phone,
    officerId,
    category: category || "General Grievance",
    message,
  });

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "grievances",
    action: "CREATE",
    id: grievance.id,
  });

  res.json({
    message: `Grievance ticket #${grievance.ticketNumber} registered successfully.`,
    grievance,
  });
});

// Officer Grievances: Get assigned grievances
routes.get("/officer/grievances", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const grievances = db.getGrievancesByOfficerId(officerId);
  res.json(grievances.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

// Officer Grievances: Update grievance status & reply
routes.put("/officer/grievances/:id/status", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const { id } = req.params;
  const { status, officerReply } = req.body;

  if (!status) {
    return res.status(400).json({ error: "Status is required" });
  }

  const updated = db.updateGrievanceStatus(id, status, officerReply);
  if (!updated) {
    return res.status(404).json({ error: "Grievance ticket not found" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "grievances",
    action: "UPDATE",
    id,
  });

  res.json({
    message: `Grievance #${updated.ticketNumber} status updated to ${status}.`,
    grievance: updated,
  });
});

// Officer Grievances: Delete grievance (Officer access only)
routes.delete("/officer/grievances/:id", authenticateJWT, authorizeRole(["officer"]), (req: any, res) => {
  const officerId = req.user!.id;
  const { id } = req.params;

  const grievances = db.getGrievancesByOfficerId(officerId);
  const grievance = grievances.find((g) => g.id === id || g.ticketNumber === id);
  if (!grievance) {
    return res.status(404).json({ error: "Grievance ticket not found or not assigned to you" });
  }

  const success = db.deleteGrievance(id);
  if (!success) {
    return res.status(500).json({ error: "Failed to delete grievance ticket" });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "grievances",
    action: "DELETE",
    id,
  });

  res.json({ message: `Grievance #${grievance.ticketNumber} deleted successfully.`, id });
});

// Customer Grievances: Get customer grievances
routes.get("/customer/grievances", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const cust = db.getCustomerById(customerId);
  if (!cust) return res.status(404).json({ error: "Customer not found" });

  const grievances = db.getGrievancesByCustomer(cust.bplCardNumber, cust.email);
  res.json(grievances.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

// Customer Grievances: Delete grievance (Citizen access permitted while in Pending or Rejected status)
routes.delete("/customer/grievances/:id", authenticateJWT, authorizeRole(["customer"]), (req: any, res) => {
  const customerId = req.user!.id;
  const cust = db.getCustomerById(customerId);
  if (!cust) return res.status(404).json({ error: "Customer profile not found" });

  const { id } = req.params;
  const grievances = db.getGrievancesByCustomer(cust.bplCardNumber, cust.email);
  const grievance = grievances.find((g) => g.id === id || g.ticketNumber === id);

  if (!grievance) {
    return res.status(404).json({ error: "Grievance ticket not found under your registered ration card." });
  }

  // Citizens can delete tickets while status is "Pending" (before officer processing) or "Rejected"
  if (grievance.status !== "Pending" && grievance.status !== "Rejected") {
    return res.status(400).json({
      error: `Cannot delete ticket #${grievance.ticketNumber}. The officer has updated the status to "${grievance.status}". Only Pending or Rejected tickets can be deleted by citizens.`
    });
  }

  const success = db.deleteGrievance(grievance.id);
  if (!success) {
    return res.status(500).json({ error: "Failed to delete grievance ticket. Please try again." });
  }

  broadcastEvent({
    type: "DATA_CHANGED",
    entity: "grievances",
    action: "DELETE",
    id: grievance.id,
  });

  res.json({
    message: `Grievance ticket #${grievance.ticketNumber} deleted successfully.`,
    id: grievance.id,
    ticketNumber: grievance.ticketNumber
  });
});

// Admin Grievances: Get all system grievances
routes.get("/admin/grievances", authenticateJWT, authorizeRole(["admin"]), (req, res) => {
  const grievances = db.getGrievances();
  res.json(grievances.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});
