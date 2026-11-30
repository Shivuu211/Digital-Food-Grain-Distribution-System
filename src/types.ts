export interface FamilyMember {
  name: string;
  age: number;
  relation: string;
}

export interface RationAllotment {
  rice: number;
  wheat: number;
  fingerMillet: number;
}

export interface Customer {
  id: string;
  bplCardNumber: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  areaOfficerId: string;
  areaOfficerName?: string;
  areaOfficerLocality?: string;
  familyMembers: FamilyMember[];
  rationAllotment: RationAllotment;
  isActive: boolean;
  aadhaarNumber?: string;
  dob?: string;
  gender?: string;
  district?: string;
  taluk?: string;
  village?: string;
  pinCode?: string;
  familyHeadName?: string;
  username?: string;
  aadhaarCardUrl?: string;
  bplCardUrl?: string;
}

export interface AreaOfficer {
  id: string;
  name: string;
  email: string;
  phone: string;
  locality: string;
  district: string;
  godownStock: {
    rice: number;
    wheat: number;
    fingerMillet: number;
  };
  isActive: boolean;
  customerCount?: number;
}

export interface Admin {
  id: string;
  name: string;
  email: string;
}

export interface RationDistribution {
  id: string;
  customerId: string;
  customerName?: string;
  bplCardNumber?: string;
  areaOfficerId: string;
  areaOfficerName?: string;
  distributedDate: string;
  month: string;
  year: number;
  items: {
    rice: number;
    wheat: number;
    fingerMillet: number;
  };
  status: "pending" | "distributed" | "missed";
  receiptNumber: string;
  locality?: string;
}

export interface Schedule {
  id: string;
  areaOfficerId: string;
  scheduledDate: string; // Start date
  endDate?: string; // End date
  startTime: string;
  endTime: string;
  locality: string;
  month: string;
  year: number;
  notes: string;
  status: "Active" | "Completed";
}

export interface FamilyMemberRequest {
  id: string;
  customerId: string;
  customerName: string;
  bplCardNumber: string;
  areaOfficerId: string;
  member: {
    name: string;
    age: number;
    relation: string;
    aadhaarNumber?: string;
  };
  reason?: string;
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
  reviewedAt?: string;
  officerNotes?: string;
}

export interface DriveRequest {
  id: string;
  scheduleId: string;
  scheduleMonth: string;
  scheduleYear: number;
  customerId: string;
  customerName: string;
  bplCardNumber: string;
  areaOfficerId: string;
  preferredDate: string;
  preferredTimeSlot?: string;
  status: "Pending" | "Confirmed" | "Ration Collected" | "Cancelled" | "Rejected";
  requestedAt: string;
  updatedAt?: string;
  officerNotes?: string;
}

export interface BPLApplication {
  id: string;
  applicationNumber: string;
  bplCardNumber: string;
  fullName: string;
  aadhaarNumber: string;
  phone: string;
  email?: string;
  dob?: string;
  gender?: string;
  annualIncome: number;
  occupation?: string;
  casteCategory?: string;
  houseNo?: string;
  street?: string;
  district: string;
  taluk?: string;
  village?: string;
  pinCode: string;
  areaOfficerId: string;
  familyHeadName?: string;
  familyMembers: {
    name: string;
    relation: string;
    age: string | number;
    gender?: string;
    aadhaar?: string;
  }[];
  documents?: {
    key: string;
    name: string;
    required: boolean;
    uploaded: boolean;
    fileName?: string;
    fileType?: string;
    fileSize?: number;
    fileData?: string;
    uploadedAt?: string;
  }[];
  username?: string;
  customerId?: string;
  status: "pending" | "approved" | "rejected";
  appliedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
  officerNotes?: string;
}

export interface Grievance {
  id: string;
  ticketNumber: string;
  citizenName: string;
  rationCardNo: string;
  email: string;
  phone?: string;
  officerId: string;
  officerName: string;
  locality: string;
  category: string;
  message: string;
  status: "Pending" | "In Progress" | "Resolved" | "Rejected";
  createdAt: string;
  updatedAt?: string;
  officerReply?: string;
}

export interface AuthState {
  token: string | null;
  user: (Customer | AreaOfficer | Admin) & { role: "customer" | "officer" | "admin" } | null;
  loading: boolean;
}
