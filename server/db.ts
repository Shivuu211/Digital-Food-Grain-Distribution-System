import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import mongoose, { Schema } from "mongoose";

// Setup MongoDB connection URI
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/digital_food_grain";

export let isConnected = false;

export async function connectMongoDB() {
  if (mongoose.connection.readyState >= 1) {
    isConnected = true;
    return;
  }
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    console.log("Connected to MongoDB successfully at", MONGODB_URI);
  } catch (err) {
    isConnected = false;
    console.error("MongoDB Connection Failed:", err);
  }
}

// Schemas & Models mapping to the JSON collections:
const customerSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
const officerSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
const adminSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
const distributionSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
const scheduleSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
const familyRequestSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
const driveRequestSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
const bplApplicationSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });
const grievanceSchema = new Schema({ id: { type: String, required: true } }, { strict: false, id: false });

export const MongoCustomer = mongoose.models.Customer || mongoose.model("Customer", customerSchema);
export const MongoOfficer = mongoose.models.AreaOfficer || mongoose.model("AreaOfficer", officerSchema);
export const MongoAdmin = mongoose.models.Admin || mongoose.model("Admin", adminSchema);
export const MongoDistribution = mongoose.models.RationDistribution || mongoose.model("RationDistribution", distributionSchema);
export const MongoSchedule = mongoose.models.Schedule || mongoose.model("Schedule", scheduleSchema);
export const MongoFamilyRequest = mongoose.models.FamilyRequest || mongoose.model("FamilyRequest", familyRequestSchema);
export const MongoDriveRequest = mongoose.models.DriveRequest || mongoose.model("DriveRequest", driveRequestSchema);
export const MongoBplApplication = mongoose.models.BplApplication || mongoose.model("BplApplication", bplApplicationSchema);
export const MongoGrievance = mongoose.models.Grievance || mongoose.model("Grievance", grievanceSchema);


// Database storage file path
const DATA_DIR = path.join(process.cwd(), "server_data");
const DB_FILE = path.join(DATA_DIR, "grain_db.json");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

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
  passwordHash: string;
  phone: string;
  address: string;
  areaOfficerId: string;
  familyMembers: FamilyMember[];
  rationAllotment: RationAllotment; // per person per month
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
  areaOfficerLocality?: string;
  aadhaarCardUrl?: string;
  bplCardUrl?: string;
}

export interface AreaOfficer {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  phone: string;
  locality: string;
  district: string;
  godownStock: {
    rice: number;
    wheat: number;
    fingerMillet: number;
  };
  isActive: boolean;
}

export interface Admin {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
}

export interface RationDistribution {
  id: string;
  customerId: string;
  customerName?: string;
  bplCardNumber?: string;
  areaOfficerId: string;
  distributedDate: string; // ISO string
  month: string; // e.g. "June"
  year: number; // e.g. 2026
  items: {
    rice: number;
    wheat: number;
    fingerMillet: number;
  };
  status: "pending" | "distributed" | "missed";
  receiptNumber: string; // auto-generated unique
}

export interface Schedule {
  id: string;
  areaOfficerId: string;
  scheduledDate: string; // YYYY-MM-DD (Start date)
  endDate?: string; // YYYY-MM-DD (End date)
  startTime: string; // e.g., "09:00"
  endTime: string; // e.g., "17:00"
  locality: string;
  month: string;
  year: number;
  notes: string;
  status?: "Active" | "Completed";
}

export function computeScheduleStatus(sched: Partial<Schedule>): "Active" | "Completed" {
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0]; // YYYY-MM-DD
  const endDateStr = sched.endDate || sched.scheduledDate || todayStr;

  if (todayStr > endDateStr) {
    return "Completed";
  } else if (todayStr === endDateStr && sched.endTime) {
    const currentHHMM = `${String(today.getHours()).padStart(2, "0")}:${String(today.getMinutes()).padStart(2, "0")}`;
    if (currentHHMM > sched.endTime) {
      return "Completed";
    }
  }
  return "Active";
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

export function formatReceiptDate(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  const day = String(d.getDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

export function generateReceiptNumber(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `FGD-${year}${month}${day}-${rand}`;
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

interface DatabaseSchema {
  customers: Customer[];
  officers: AreaOfficer[];
  admins: Admin[];
  distributions: RationDistribution[];
  schedules: Schedule[];
  familyRequests: FamilyMemberRequest[];
  driveRequests: DriveRequest[];
  bplApplications: BPLApplication[];
  grievances: Grievance[];
}

class ResilientDatabase {
  private data: DatabaseSchema = {
    customers: [],
    officers: [],
    admins: [],
    distributions: [],
    schedules: [],
    familyRequests: [],
    driveRequests: [],
    bplApplications: [],
    grievances: [],
  };

  constructor() {
    this.load();
    if (this.isEmpty()) {
      this.seedInitialData();
    }
    this.initMongoDB();
  }

  private async initMongoDB() {
    await connectMongoDB();
    if (isConnected) {
      console.log("Syncing MongoDB with local memory state...");
      await this.syncFromMongoDB();
    }
  }

  private async syncFromMongoDB() {
    try {
      const customerCount = await MongoCustomer.countDocuments();
      if (customerCount > 0) {
        console.log("Loading database state from MongoDB...");
        const customers = await MongoCustomer.find().lean();
        const officers = await MongoOfficer.find().lean();
        const admins = await MongoAdmin.find().lean();
        const distributions = await MongoDistribution.find().lean();
        const schedules = await MongoSchedule.find().lean();
        const familyRequests = await MongoFamilyRequest.find().lean();
        const driveRequests = await MongoDriveRequest.find().lean();
        const bplApplications = await MongoBplApplication.find().lean();
        const grievances = await MongoGrievance.find().lean();

        // Clean up and deduplicate customers by unique bplCardNumber / id
        const seenCards = new Set<string>();
        const uniqueCustomers: any[] = [];
        for (const cust of customers) {
          const { _id, __v, ...rest } = cust as any;
          const key = (rest.bplCardNumber || rest.id || "").trim().toLowerCase();
          if (key && !seenCards.has(key)) {
            seenCards.add(key);
            uniqueCustomers.push(rest);
          }
        }

        this.data = {
          customers: uniqueCustomers as any,
          officers: officers.map(({ _id, __v, ...rest }: any) => rest) as any,
          admins: admins.map(({ _id, __v, ...rest }: any) => rest) as any,
          distributions: distributions.map(({ _id, __v, ...rest }: any) => rest) as any,
          schedules: schedules.map(({ _id, __v, ...rest }: any) => rest) as any,
          familyRequests: familyRequests.map(({ _id, __v, ...rest }: any) => rest) as any,
          driveRequests: driveRequests.map(({ _id, __v, ...rest }: any) => rest) as any,
          bplApplications: bplApplications.map(({ _id, __v, ...rest }: any) => rest) as any,
          grievances: grievances.map(({ _id, __v, ...rest }: any) => rest) as any,
        };
        console.log(`Memory database loaded from MongoDB successfully (${uniqueCustomers.length} unique cardholders).`);
        this.repairMissingIds();
        fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2));

        if (uniqueCustomers.length !== customers.length) {
          console.log(`Pruning ${customers.length - uniqueCustomers.length} duplicate customer documents from MongoDB...`);
          await this.syncToMongoDB();
        }
      } else {
        console.log("MongoDB is empty. Seeding local memory state into MongoDB...");
        await this.syncToMongoDB();
      }
    } catch (err) {
      console.error("Failed to sync from MongoDB:", err);
    }
  }

  private async syncToMongoDB() {
    if (!isConnected) return;
    try {
      const syncCollection = async (model: any, items: any[]) => {
        await model.deleteMany({});
        if (items && items.length > 0) {
          await model.insertMany(items);
        }
      };

      await syncCollection(MongoCustomer, this.data.customers);
      await syncCollection(MongoOfficer, this.data.officers);
      await syncCollection(MongoAdmin, this.data.admins);
      await syncCollection(MongoDistribution, this.data.distributions);
      await syncCollection(MongoSchedule, this.data.schedules);
      await syncCollection(MongoFamilyRequest, this.data.familyRequests);
      await syncCollection(MongoDriveRequest, this.data.driveRequests);
      await syncCollection(MongoBplApplication, this.data.bplApplications);
      await syncCollection(MongoGrievance, this.data.grievances);

      console.log("Successfully synchronized memory state to MongoDB.");
    } catch (err) {
      console.error("Failed to sync to MongoDB:", err);
    }
  }

  private load() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, "utf-8");
        this.data = JSON.parse(fileContent);
        this.migrateData();
        this.repairMissingIds();
      }
    } catch (error) {
      console.error("Failed to load resilient database, resetting...", error);
    }
  }

  private migrateData() {
    let changed = false;

    // Deduplicate customer records by unique BPL Card Number / id
    if (this.data.customers && this.data.customers.length > 0) {
      const seenCards = new Set<string>();
      const initialLen = this.data.customers.length;
      const deduplicated: Customer[] = [];
      for (const cust of this.data.customers) {
        const key = (cust.bplCardNumber || cust.id || "").trim().toLowerCase();
        if (key && !seenCards.has(key)) {
          seenCards.add(key);
          deduplicated.push(cust);
        }
      }
      if (deduplicated.length !== initialLen) {
        console.log(`migrateData: Pruned duplicate customers (${initialLen} -> ${deduplicated.length})`);
        this.data.customers = deduplicated;
        changed = true;
      }
    }

    if (this.data.officers) {
      for (const officer of this.data.officers) {
        if (officer.godownStock && ("sugar" in officer.godownStock || "kerosene" in officer.godownStock)) {
          const oldStock = officer.godownStock as any;
          officer.godownStock = {
            rice: oldStock.rice ?? 0,
            wheat: oldStock.wheat ?? 0,
            fingerMillet: (oldStock.sugar ?? 0) * 2 + (oldStock.kerosene ?? 0) || 500,
          };
          changed = true;
        }
      }
    }

    if (this.data.customers && this.data.officers) {
      for (const customer of this.data.customers) {
        if (customer.rationAllotment && ("sugar" in customer.rationAllotment || "kerosene" in customer.rationAllotment)) {
          const oldAllotment = customer.rationAllotment as any;
          customer.rationAllotment = {
            rice: oldAllotment.rice ?? 5,
            wheat: oldAllotment.wheat ?? 3,
            fingerMillet: 4,
          };
          changed = true;
        }

        // Sync customer areaOfficerId to matching officer locality based on address/village if unassigned
        const fullAddr = `${customer.address || ""} ${customer.village || ""} ${customer.district || ""}`.toLowerCase();
        if (fullAddr.trim() && !customer.areaOfficerId) {
          for (const officer of this.data.officers) {
            const locKws = officer.locality.toLowerCase().split(/\s+/).filter((k) => k.length >= 4 && k !== "sector" && k !== "block");
            if (locKws.some((kw) => fullAddr.includes(kw))) {
              customer.areaOfficerId = officer.id;
              changed = true;
            }
          }
        }
      }
    }

    if (this.data.distributions) {
      for (const dist of this.data.distributions) {
        if (dist.items && ("sugar" in dist.items || "kerosene" in dist.items)) {
          const oldItems = dist.items as any;
          dist.items = {
            rice: oldItems.rice ?? 0,
            wheat: oldItems.wheat ?? 0,
            fingerMillet: (oldItems.sugar ?? 0) * 2 + (oldItems.kerosene ?? 0) || 16,
          };
          changed = true;
        }
      }
    }

    if (!this.data.familyRequests) {
      this.data.familyRequests = [];
      changed = true;
    }

    if (!this.data.driveRequests) {
      this.data.driveRequests = [];
      changed = true;
    }

    if (!this.data.bplApplications) {
      this.data.bplApplications = [];
      changed = true;
    }

    if (!this.data.grievances) {
      this.data.grievances = [
        {
          id: "grv-1",
          ticketNumber: "GRV-2026-1042",
          citizenName: "Ramesh Pujari",
          rationCardNo: "BPL293847581",
          email: "ramesh@gmail.com",
          phone: "9448012345",
          officerId: "officer-1",
          officerName: "Rajesh Kumar",
          locality: "Indiranagar Sector 4",
          category: "Ration Drive Schedule",
          message: "Requesting home delivery distribution for senior citizens unable to reach the drive venue.",
          status: "Pending",
          createdAt: new Date(Date.now() - 3600000 * 24).toISOString()
        },
        {
          id: "grv-2",
          ticketNumber: "GRV-2026-0981",
          citizenName: "Fatima Bi",
          rationCardNo: "BPL293847582",
          email: "fatima@gmail.com",
          phone: "9448012346",
          officerId: "officer-1",
          officerName: "Rajesh Kumar",
          locality: "Indiranagar Sector 4",
          category: "Biometric Verification",
          message: "Fingerprint verification failed twice at Indiranagar distribution shop during previous visit.",
          status: "In Progress",
          officerReply: "Officer verified Aadhaar OTP fallback access granted for next visit.",
          createdAt: new Date(Date.now() - 3600000 * 48).toISOString()
        },
        {
          id: "grv-3",
          ticketNumber: "GRV-2026-0850",
          citizenName: "Anand Kumar",
          rationCardNo: "BPL293847584",
          email: "anand@gmail.com",
          phone: "9448012348",
          officerId: "officer-2",
          officerName: "Suman Singh",
          locality: "Rajajinagar Block 2",
          category: "Stock Availability",
          message: "Finger millet stock was temporarily out at Rajajinagar FPS warehouse last week.",
          status: "Resolved",
          officerReply: "Warehouse restocked with 450kg finger millet. Allotment collected.",
          createdAt: new Date(Date.now() - 3600000 * 72).toISOString()
        }
      ];
      changed = true;
    }

    if (changed) {
      this.save();
    }
  }

  private repairMissingIds() {
    let changed = false;

    // 1. Admins
    if (this.data.admins) {
      this.data.admins.forEach((admin, index) => {
        if (!admin.id) {
          admin.id = `admin-${index + 1}`;
          changed = true;
        }
      });
    }

    // 2. Officers
    if (this.data.officers) {
      this.data.officers.forEach((officer, index) => {
        if (!officer.id) {
          if (officer.name.includes("Rajesh")) officer.id = "officer-1";
          else if (officer.name.includes("Suman")) officer.id = "officer-2";
          else officer.id = `officer-gen-${Date.now()}-${index}`;
          changed = true;
        }
      });
    }

    // 3. Customers
    if (this.data.customers) {
      this.data.customers.forEach((cust, index) => {
        if (!cust.id) {
          const cardNo = cust.bplCardNumber;
          if (cardNo === "BPL293847581") cust.id = "cust-1";
          else if (cardNo === "BPL293847582") cust.id = "cust-2";
          else if (cardNo === "BPL293847583") cust.id = "cust-3";
          else if (cardNo === "BPL293847584") cust.id = "cust-4";
          else if (cardNo === "BPL293847585") cust.id = "cust-5";
          else if (cardNo === "BPL293847586") cust.id = "cust-6";
          else if (cust.username === "amar" || cardNo === "BPL111") cust.id = "customer-gen-1787311756545";
          else cust.id = `customer-gen-${Date.now()}-${index}`;
          changed = true;
        }
      });
    }

    // 4. Distributions
    if (this.data.distributions) {
      this.data.distributions.forEach((dist, index) => {
        if (!dist.id) {
          const custId = dist.customerId || `cust-${index + 1}`;
          dist.id = `dist-${custId}-${(dist.month || "month").toLowerCase()}-${dist.year || 2026}`;
          changed = true;
        }
      });
    }

    // 5. Schedules
    if (this.data.schedules) {
      this.data.schedules.forEach((sched, index) => {
        if (!sched.id) {
          sched.id = `sched-${Date.now()}-${index}`;
          changed = true;
        }
      });
    }

    // 6. Drive Requests
    if (this.data.driveRequests) {
      this.data.driveRequests.forEach((req, index) => {
        if (!req.id) {
          req.id = `drq-${Date.now()}-${index}`;
          changed = true;
        }
      });
    }

    // 7. Family Requests
    if (this.data.familyRequests) {
      this.data.familyRequests.forEach((req, index) => {
        if (!req.id) {
          req.id = `freq-${Date.now()}-${index}`;
          changed = true;
        }
      });
    }

    // 8. BPL Applications
    if (this.data.bplApplications) {
      this.data.bplApplications.forEach((app, index) => {
        if (!app.id) {
          app.id = `bpl-app-${Date.now()}-${index}`;
          changed = true;
        }
      });
    }

    // 9. Grievances
    if (this.data.grievances) {
      this.data.grievances.forEach((grv, index) => {
        if (!grv.id) {
          grv.id = `grv-${index + 1}`;
          changed = true;
        }
      });
    }

    if (changed) {
      console.log("Database ID repairs applied.");
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), "utf-8");
      this.syncToMongoDB();
    }
  }

  public save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), "utf-8");
      this.syncToMongoDB();
    } catch (error) {
      console.error("Failed to save resilient database", error);
    }
  }

  private isEmpty(): boolean {
    return (
      this.data.admins.length === 0 &&
      this.data.officers.length === 0 &&
      this.data.customers.length === 0
    );
  }

  public seedInitialData() {
    console.log("Seeding initial grain database data...");

    // 1 Admin
    const adminPasswordHash = bcrypt.hashSync("Admin@123", 10);
    const admins: Admin[] = [
      {
        id: "admin-1",
        name: "Director General Food",
        email: "admin@grain.gov.in",
        passwordHash: adminPasswordHash,
      },
    ];

    // 2 Area Officers
    const officerPasswordHash = bcrypt.hashSync("Officer@123", 10);
    const officers: AreaOfficer[] = [
      {
        id: "officer-1",
        name: "Rajesh Kumar",
        email: "rajesh.officer@grain.gov.in",
        passwordHash: officerPasswordHash,
        phone: "9876543210",
        locality: "Indiranagar Sector 4",
        district: "Bengaluru Urban",
        godownStock: {
          rice: 1200,
          wheat: 800,
          fingerMillet: 600,
        },
        isActive: true,
      },
      {
        id: "officer-2",
        name: "Suman Singh",
        email: "suman.officer@grain.gov.in",
        passwordHash: officerPasswordHash,
        phone: "8765432109",
        locality: "Rajajinagar Block 2",
        district: "Bengaluru West",
        godownStock: {
          rice: 950,
          wheat: 600,
          fingerMillet: 450,
        },
        isActive: true,
      },
    ];

    // 6 Customers (3 per officer), each with 4 family members
    const customerPasswordHash = bcrypt.hashSync("Customer@123", 10);
    
    // Monthly Allotment per person: Rice 5kg, Wheat 3kg, Finger millet 4kg
    const defaultAllotment = { rice: 5, wheat: 3, fingerMillet: 4 };

    const customers: Customer[] = [
      // Officer 1 Customers
      {
        id: "cust-1",
        bplCardNumber: "BPL293847581",
        name: "Ramesh Pujari",
        email: "ramesh@gmail.com",
        passwordHash: customerPasswordHash,
        phone: "9448012345",
        address: "No 45, 2nd Cross, Indiranagar, Bengaluru",
        areaOfficerId: "officer-1",
        familyMembers: [
          { name: "Ramesh Pujari", age: 45, relation: "Self (Head)" },
          { name: "Sita Pujari", age: 40, relation: "Spouse" },
          { name: "Gopal Pujari", age: 18, relation: "Son" },
          { name: "Anu Pujari", age: 15, relation: "Daughter" },
        ],
        rationAllotment: defaultAllotment,
        isActive: true,
      },
      {
        id: "cust-2",
        bplCardNumber: "BPL293847582",
        name: "Fatima Bi",
        email: "fatima@gmail.com",
        passwordHash: customerPasswordHash,
        phone: "9448012346",
        address: "No 12, Masjid Road, Indiranagar, Bengaluru",
        areaOfficerId: "officer-1",
        familyMembers: [
          { name: "Fatima Bi", age: 50, relation: "Self (Head)" },
          { name: "Yusuf Ahmed", age: 52, relation: "Spouse" },
          { name: "Zara Ahmed", age: 22, relation: "Daughter" },
          { name: "Imran Ahmed", age: 20, relation: "Son" },
        ],
        rationAllotment: defaultAllotment,
        isActive: true,
      },
      {
        id: "cust-3",
        bplCardNumber: "BPL293847583",
        name: "Anthonyswamy M",
        email: "anthony@gmail.com",
        passwordHash: customerPasswordHash,
        phone: "9448012347",
        address: "No 88, Church Road, Indiranagar, Bengaluru",
        areaOfficerId: "officer-1",
        familyMembers: [
          { name: "Anthonyswamy M", age: 38, relation: "Self (Head)" },
          { name: "Mary Swamy", age: 35, relation: "Spouse" },
          { name: "David Swamy", age: 12, relation: "Son" },
          { name: "Rosy Swamy", age: 8, relation: "Daughter" },
        ],
        rationAllotment: defaultAllotment,
        isActive: true,
      },
      // Officer 2 Customers
      {
        id: "cust-4",
        bplCardNumber: "BPL293847584",
        name: "Basavaraju K",
        email: "basavaraj@gmail.com",
        passwordHash: customerPasswordHash,
        phone: "9448012348",
        address: "No 512, 5th Block, Rajajinagar, Bengaluru",
        areaOfficerId: "officer-2",
        familyMembers: [
          { name: "Basavaraju K", age: 60, relation: "Self (Head)" },
          { name: "Nandini K", age: 52, relation: "Spouse" },
          { name: "Shivu K", age: 28, relation: "Son" },
          { name: "Meena K", age: 24, relation: "Daughter" },
        ],
        rationAllotment: defaultAllotment,
        isActive: true,
      },
      {
        id: "cust-5",
        bplCardNumber: "BPL293847585",
        name: "Muniraju Y",
        email: "muniraju@gmail.com",
        passwordHash: customerPasswordHash,
        phone: "9448012349",
        address: "No 104, Slum Quarters, Rajajinagar, Bengaluru",
        areaOfficerId: "officer-2",
        familyMembers: [
          { name: "Muniraju Y", age: 44, relation: "Self (Head)" },
          { name: "Lakshmi M", age: 38, relation: "Spouse" },
          { name: "Kiran M", age: 16, relation: "Son" },
          { name: "Jyothi M", age: 14, relation: "Daughter" },
        ],
        rationAllotment: defaultAllotment,
        isActive: true,
      },
      {
        id: "cust-6",
        bplCardNumber: "BPL293847586",
        name: "Gurpreet Singh",
        email: "gurpreet@gmail.com",
        passwordHash: customerPasswordHash,
        phone: "9448012350",
        address: "No 7, Gurudwara Lane, Rajajinagar, Bengaluru",
        areaOfficerId: "officer-2",
        familyMembers: [
          { name: "Gurpreet Singh", age: 42, relation: "Self (Head)" },
          { name: "Harpreet Kaur", age: 39, relation: "Spouse" },
          { name: "Jaspreet Singh", age: 17, relation: "Son" },
          { name: "Manpreet Kaur", age: 11, relation: "Daughter" },
        ],
        rationAllotment: defaultAllotment,
        isActive: true,
      },
    ];

    // Past 3 months of distribution records (March, April, May 2026)
    const distributions: RationDistribution[] = [];
    const months = ["March", "April", "May"];
    
    let receiptCounter = 10001;

    for (const customer of customers) {
      const familySize = customer.familyMembers.length;
      const items = {
        rice: customer.rationAllotment.rice * familySize,
        wheat: customer.rationAllotment.wheat * familySize,
        fingerMillet: customer.rationAllotment.fingerMillet * familySize,
      };

      for (let i = 0; i < months.length; i++) {
        const month = months[i];
        const year = 2026;
        distributions.push({
          id: `dist-${customer.id}-${month.toLowerCase()}`,
          customerId: customer.id,
          areaOfficerId: customer.areaOfficerId,
          distributedDate: new Date(2026, i + 2, 10 + Math.floor(Math.random() * 10)).toISOString(),
          month,
          year,
          items,
          status: "distributed",
          receiptNumber: `RCPT${receiptCounter++}`,
        });
      }

      // Add a pending or missed distribution for June 2026
      distributions.push({
        id: `dist-${customer.id}-june`,
        customerId: customer.id,
        areaOfficerId: customer.areaOfficerId,
        distributedDate: "",
        month: "June",
        year: 2026,
        items,
        status: Math.random() > 0.3 ? "pending" : "distributed",
        receiptNumber: `RCPT${receiptCounter++}`,
      });
    }

    // Set distributed dates for those marked distributed in June
    for (const dist of distributions) {
      if (dist.month === "June" && dist.status === "distributed") {
        dist.distributedDate = new Date(2026, 5, 12).toISOString();
      }
    }

    // Distribution drives and schedules
    const schedules: Schedule[] = [
      {
        id: "sched-1",
        areaOfficerId: "officer-1",
        scheduledDate: "2026-07-01",
        endDate: "2026-07-10",
        startTime: "09:00",
        endTime: "16:00",
        locality: "Indiranagar Sector 4 Rations Counter",
        month: "July",
        year: 2026,
        notes: "Phase 1 July distribution drive for token holders. (Drive Completed)",
        status: "Completed",
      },
      {
        id: "sched-2",
        areaOfficerId: "officer-1",
        scheduledDate: "2026-07-11",
        endDate: "2026-07-20",
        startTime: "09:00",
        endTime: "16:00",
        locality: "Indiranagar Sector 4 Rations Counter",
        month: "July",
        year: 2026,
        notes: "Phase 2 July distribution for remaining cards. (Drive Completed)",
        status: "Completed",
      },
      {
        id: "sched-3",
        areaOfficerId: "officer-1",
        scheduledDate: "2026-08-01",
        endDate: "2026-08-15",
        startTime: "09:00",
        endTime: "17:00",
        locality: "Indiranagar Main Distribution Center",
        month: "August",
        year: 2026,
        notes: "Active Phase 3 August allotment drive. Biometric verification active.",
        status: "Active",
      },
      {
        id: "sched-4",
        areaOfficerId: "officer-2",
        scheduledDate: "2026-07-01",
        endDate: "2026-07-15",
        startTime: "08:30",
        endTime: "17:00",
        locality: "Rajajinagar Block 2 Godown",
        month: "July",
        year: 2026,
        notes: "Phase 1 stock dispensation for Rajajinagar sector. (Drive Completed)",
        status: "Completed",
      },
      {
        id: "sched-5",
        areaOfficerId: "officer-2",
        scheduledDate: "2026-07-22",
        endDate: "2026-08-05",
        startTime: "08:30",
        endTime: "17:00",
        locality: "Rajajinagar Main Distribution Center",
        month: "August",
        year: 2026,
        notes: "Active August distribution drive. Token system in effect.",
        status: "Active",
      },
    ];

    const driveRequests: DriveRequest[] = [
      {
        id: "dreq-1",
        scheduleId: "sched-3",
        scheduleMonth: "July",
        scheduleYear: 2026,
        customerId: "cust-1",
        customerName: "Rajesh Kumar",
        bplCardNumber: "KA01BPL9821",
        areaOfficerId: "officer-1",
        preferredDate: "2026-07-28",
        preferredTimeSlot: "10:00 AM - 12:00 PM",
        status: "Confirmed",
        requestedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        updatedAt: new Date(Date.now() - 86400000).toISOString(),
        officerNotes: "Slot confirmed for 28th July morning session.",
      },
      {
        id: "dreq-2",
        scheduleId: "sched-3",
        scheduleMonth: "July",
        scheduleYear: 2026,
        customerId: "cust-2",
        customerName: "Sunita Devi",
        bplCardNumber: "KA01BPL9822",
        areaOfficerId: "officer-1",
        preferredDate: "2026-07-29",
        preferredTimeSlot: "02:00 PM - 04:00 PM",
        status: "Pending",
        requestedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
      },
    ];

    const bplApplications: BPLApplication[] = [
      {
        id: "bpl-app-101",
        applicationNumber: "BPL-APP-2026-88120",
        bplCardNumber: "BPL98231041",
        fullName: "Shivaram Gowda",
        aadhaarNumber: "883492015521",
        phone: "9845109283",
        email: "shivaram.gowda@gmail.com",
        dob: "1985-06-14",
        gender: "Male",
        annualIncome: 65000,
        occupation: "Marginal Farmer",
        casteCategory: "OBC",
        houseNo: "#18",
        street: "Gram Panchayat Road",
        district: "Bengaluru Urban",
        taluk: "KR Puram",
        village: "Varthur",
        pinCode: "560087",
        areaOfficerId: "officer-1",
        familyHeadName: "Shivaram Gowda",
        familyMembers: [
          { name: "Shivaram Gowda", relation: "Self / Head", age: 41, gender: "Male", aadhaar: "883492015521" },
          { name: "Savitri Gowda", relation: "Spouse", age: 36, gender: "Female", aadhaar: "883492015522" },
          { name: "Praveen Gowda", relation: "Son", age: 14, gender: "Male", aadhaar: "883492015523" }
        ],
        documents: [
          { key: "identityProof", name: "Identity Proof (Aadhaar)", required: true, uploaded: true, fileName: "Aadhaar_Shivaram.pdf" },
          { key: "incomeCert", name: "Income Certificate (< ₹1.2L)", required: true, uploaded: true, fileName: "Tahsildar_Income_Cert.pdf" },
          { key: "selfDeclaration", name: "Signed Self Declaration", required: true, uploaded: true, fileName: "Affidavit_Signed.pdf" }
        ],
        username: "shivaram85",
        status: "pending",
        appliedAt: new Date(Date.now() - 3600000 * 12).toISOString()
      },
      {
        id: "bpl-app-102",
        applicationNumber: "BPL-APP-2026-92104",
        bplCardNumber: "BPL77410293",
        fullName: "Meenakshi Sundaram",
        aadhaarNumber: "771239048812",
        phone: "9731204891",
        email: "meenakshi.s@gmail.com",
        dob: "1990-11-22",
        gender: "Female",
        annualIncome: 82000,
        occupation: "Domestic Worker",
        casteCategory: "SC",
        houseNo: "#204",
        street: "Slum Board Quarters, Block B",
        district: "Bengaluru West",
        taluk: "Rajajinagar",
        village: "Rajajinagar Sector 2",
        pinCode: "560010",
        areaOfficerId: "officer-2",
        familyHeadName: "Meenakshi Sundaram",
        familyMembers: [
          { name: "Meenakshi Sundaram", relation: "Self / Head", age: 35, gender: "Female", aadhaar: "771239048812" },
          { name: "Kavitha Sundaram", relation: "Daughter", age: 12, gender: "Female", aadhaar: "771239048813" }
        ],
        documents: [
          { key: "identityProof", name: "Identity Proof (Aadhaar)", required: true, uploaded: true, fileName: "Meenakshi_Aadhaar.pdf" },
          { key: "incomeCert", name: "Revenue Income Cert", required: true, uploaded: true, fileName: "Income_Revenue.pdf" }
        ],
        username: "meenakshi90",
        status: "pending",
        appliedAt: new Date(Date.now() - 3600000 * 36).toISOString()
      }
    ];

    const grievances: Grievance[] = [
      {
        id: "grv-1",
        ticketNumber: "GRV-2026-1042",
        citizenName: "Ramesh Pujari",
        rationCardNo: "BPL293847581",
        email: "ramesh@gmail.com",
        phone: "9448012345",
        officerId: "officer-1",
        officerName: "Rajesh Kumar",
        locality: "Indiranagar Sector 4",
        category: "Ration Drive Schedule",
        message: "Requesting home delivery distribution for senior citizens unable to reach the drive venue.",
        status: "Pending",
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString()
      },
      {
        id: "grv-2",
        ticketNumber: "GRV-2026-0981",
        citizenName: "Fatima Bi",
        rationCardNo: "BPL293847582",
        email: "fatima@gmail.com",
        phone: "9448012346",
        officerId: "officer-1",
        officerName: "Rajesh Kumar",
        locality: "Indiranagar Sector 4",
        category: "Biometric Verification",
        message: "Fingerprint verification failed twice at Indiranagar distribution shop during previous visit.",
        status: "In Progress",
        officerReply: "Officer verified Aadhaar OTP fallback access granted for next visit.",
        createdAt: new Date(Date.now() - 3600000 * 48).toISOString()
      },
      {
        id: "grv-3",
        ticketNumber: "GRV-2026-0850",
        citizenName: "Anand Kumar",
        rationCardNo: "BPL293847584",
        email: "anand@gmail.com",
        phone: "9448012348",
        officerId: "officer-2",
        officerName: "Suman Singh",
        locality: "Rajajinagar Block 2",
        category: "Stock Availability",
        message: "Finger millet stock was temporarily out at Rajajinagar FPS warehouse last week.",
        status: "Resolved",
        officerReply: "Warehouse restocked with 450kg finger millet. Allotment collected.",
        createdAt: new Date(Date.now() - 3600000 * 72).toISOString()
      }
    ];

    this.data = {
      admins,
      officers,
      customers,
      distributions,
      schedules,
      familyRequests: [],
      driveRequests,
      bplApplications,
      grievances
    };

    this.save();
    console.log("Seeding complete. Saved database with success!");
  }

  // Admin APIs
  public getAdmins(): Admin[] {
    return this.data.admins;
  }

  public getAdminByEmail(email: string): Admin | undefined {
    const clean = email.toLowerCase().trim();
    return this.data.admins.find((a) =>
      a.email.toLowerCase() === clean ||
      (clean === "admin@gmail.com" && a.email.toLowerCase() === "admin@grain.gov.in")
    );
  }

  public getAdminById(id: string): Admin | undefined {
    return this.data.admins.find((a) => a.id === id);
  }

  // Officer APIs
  public getOfficers(): AreaOfficer[] {
    return this.data.officers;
  }

  public getOfficerById(id: string): AreaOfficer | undefined {
    return this.data.officers.find((o) => o.id === id);
  }

  public getOfficerByEmail(email: string): AreaOfficer | undefined {
    const clean = email.toLowerCase().trim();
    return this.data.officers.find((o) =>
      o.email.toLowerCase() === clean ||
      (clean === "officer1@gmail.com" && o.id === "officer-1")
    );
  }

  public createOfficer(officer: Omit<AreaOfficer, "id">): AreaOfficer {
    const id = `officer-gen-${Date.now()}`;
    const newOfficer: AreaOfficer = {
      ...officer,
      id,
    };
    this.data.officers.push(newOfficer);
    this.save();
    return newOfficer;
  }

  public deleteOfficer(id: string): boolean {
    const initialLength = this.data.officers.length;
    this.data.officers = this.data.officers.filter((o) => o.id !== id);
    if (this.data.officers.length < initialLength) {
      // Find all customers assigned to this officer, collect their IDs, BPL cards, emails, and Aadhaar numbers
      const customerIdsToDelete = new Set<string>();
      const deletedCustomerCards = new Set<string>();
      const deletedCustomerEmails = new Set<string>();
      const deletedCustomerAadhaars = new Set<string>();

      if (this.data.customers) {
        this.data.customers.forEach((c) => {
          if (c.areaOfficerId === id) {
            customerIdsToDelete.add(c.id);
            if (c.bplCardNumber) deletedCustomerCards.add(c.bplCardNumber.toLowerCase().trim());
            if (c.email) deletedCustomerEmails.add(c.email.toLowerCase().trim());
            if (c.aadhaarNumber) deletedCustomerAadhaars.add(c.aadhaarNumber.toLowerCase().trim());
          }
        });
        // Delete assigned customers
        this.data.customers = this.data.customers.filter((c) => !customerIdsToDelete.has(c.id));
      }

      // Cascade delete associated schedules (drives)
      if (this.data.schedules) {
        this.data.schedules = this.data.schedules.filter((s) => s.areaOfficerId !== id);
      }

      // Cascade delete associated drive request slots
      if (this.data.driveRequests) {
        this.data.driveRequests = this.data.driveRequests.filter(
          (dr) => dr.areaOfficerId !== id && !customerIdsToDelete.has(dr.customerId || "")
        );
      }

      // Cascade delete associated ration distributions
      if (this.data.distributions) {
        this.data.distributions = this.data.distributions.filter(
          (d) => d.areaOfficerId !== id && !customerIdsToDelete.has(d.customerId || "")
        );
      }

      // Cascade delete associated family member requests
      if (this.data.familyRequests) {
        this.data.familyRequests = this.data.familyRequests.filter(
          (fr) => fr.areaOfficerId !== id && !customerIdsToDelete.has(fr.customerId || "")
        );
      }

      // Cascade delete associated BPL Applications
      if (this.data.bplApplications) {
        this.data.bplApplications = this.data.bplApplications.filter((app) => {
          const card = app.bplCardNumber ? app.bplCardNumber.toLowerCase().trim() : "";
          const aadh = app.aadhaarNumber ? app.aadhaarNumber.toLowerCase().trim() : "";
          return app.areaOfficerId !== id && 
                 !customerIdsToDelete.has(app.customerId || "") && 
                 !deletedCustomerCards.has(card) && 
                 !deletedCustomerAadhaars.has(aadh);
        });
      }

      // Cascade delete grievances/complaints
      if (this.data.grievances) {
        this.data.grievances = this.data.grievances.filter((g) => {
          const card = g.rationCardNo ? g.rationCardNo.toLowerCase().trim() : "";
          const email = g.email ? g.email.toLowerCase().trim() : "";
          return g.officerId !== id && !deletedCustomerCards.has(card) && !deletedCustomerEmails.has(email);
        });
      }

      this.save();
      return true;
    }
    return false;
  }

  public updateOfficerStock(id: string, stock: { rice: number; wheat: number; fingerMillet: number }) {
    const officer = this.getOfficerById(id);
    if (officer) {
      officer.godownStock = stock;
      this.save();
      return officer;
    }
    return null;
  }

  public updateOfficer(
    id: string,
    updates: {
      name: string;
      email: string;
      phone: string;
      locality: string;
      district: string;
      godownStock: { rice: number; wheat: number; fingerMillet: number };
      isActive: boolean;
    }
  ): AreaOfficer | null {
    const officer = this.getOfficerById(id);
    if (officer) {
      officer.name = updates.name;
      officer.email = updates.email;
      officer.phone = updates.phone;
      officer.locality = updates.locality;
      officer.district = updates.district;
      officer.godownStock = updates.godownStock;
      officer.isActive = updates.isActive;
      this.save();
      return officer;
    }
    return null;
  }

  public deductOfficerStock(
    id: string,
    items: { rice?: number; wheat?: number; fingerMillet?: number }
  ): { success: boolean; error?: string; remainingStock?: { rice: number; wheat: number; fingerMillet: number } } {
    const officer = this.getOfficerById(id);
    if (!officer) {
      return { success: false, error: "Officer not found" };
    }

    if (!officer.godownStock) {
      officer.godownStock = { rice: 0, wheat: 0, fingerMillet: 0 };
    }

    const r = items.rice || 0;
    const w = items.wheat || 0;
    const m = items.fingerMillet || 0;

    if (
      (officer.godownStock.rice || 0) < r ||
      (officer.godownStock.wheat || 0) < w ||
      (officer.godownStock.fingerMillet || 0) < m
    ) {
      return {
        success: false,
        error: `Insufficient godown stock. Required: Rice ${r}kg, Wheat ${w}kg, Millet ${m}kg. Available: Rice ${officer.godownStock.rice || 0}kg, Wheat ${officer.godownStock.wheat || 0}kg, Millet ${officer.godownStock.fingerMillet || 0}kg.`,
      };
    }

    officer.godownStock.rice = Math.max(0, (officer.godownStock.rice || 0) - r);
    officer.godownStock.wheat = Math.max(0, (officer.godownStock.wheat || 0) - w);
    officer.godownStock.fingerMillet = Math.max(0, (officer.godownStock.fingerMillet || 0) - m);

    this.save();
    return { success: true, remainingStock: officer.godownStock };
  }

  // Customer APIs
  public getCustomers(): Customer[] {
    const seen = new Set<string>();
    const unique: Customer[] = [];
    for (const c of this.data.customers) {
      const key = (c.bplCardNumber || c.id || "").trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        unique.push(c);
      }
    }
    return unique;
  }

  public getCustomersByOfficer(officerId: string): Customer[] {
    const seen = new Set<string>();
    const unique: Customer[] = [];
    for (const c of this.data.customers) {
      const key = (c.bplCardNumber || c.id || "").trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        if (c.areaOfficerId === officerId || (!c.areaOfficerId && officerId === "officer-1")) {
          unique.push(c);
        }
      }
    }
    return unique;
  }

  public getCustomerById(id: string): Customer | undefined {
    return this.data.customers.find((c) => c.id === id);
  }

  public getCustomerByCardNumber(bplCardNumber: string): Customer | undefined {
    if (!bplCardNumber) return undefined;
    const term = bplCardNumber.trim().toLowerCase();
    return this.data.customers.find(
      (c) =>
        (c.bplCardNumber && c.bplCardNumber.toLowerCase() === term) ||
        (c.username && c.username.toLowerCase() === term) ||
        (c.aadhaarNumber && c.aadhaarNumber === term) ||
        (c.phone && c.phone === term)
    );
  }

  public createCustomer(customer: Omit<Customer, "id">): Customer {
    const id = `customer-gen-${Date.now()}`;
    const newCustomer: Customer = {
      ...customer,
      id,
    };
    this.data.customers.push(newCustomer);
    this.save();
    return newCustomer;
  }

  public updateCustomer(id: string, updatedFields: Partial<Customer>): Customer | undefined {
    const customerIdx = this.data.customers.findIndex((c) => c.id === id);
    if (customerIdx === -1) return undefined;

    this.data.customers[customerIdx] = {
      ...this.data.customers[customerIdx],
      ...updatedFields,
    };
    this.save();
    return this.data.customers[customerIdx];
  }

  public deleteCustomer(id: string): boolean {
    const customer = this.getCustomerById(id);
    if (!customer) return false;
    const initialLen = this.data.customers.length;
    this.data.customers = this.data.customers.filter((c) => c.id !== id);
    const deleted = this.data.customers.length < initialLen;
    if (deleted) {
      const cardNo = (customer.bplCardNumber || "").toLowerCase().trim();
      // Cascade delete related records
      this.data.distributions = (this.data.distributions || []).filter((d) => d.customerId !== id);
      this.data.familyRequests = (this.data.familyRequests || []).filter((fr) => fr.customerId !== id);
      this.data.driveRequests = (this.data.driveRequests || []).filter((dr) => dr.customerId !== id);
      if (cardNo) {
        this.data.grievances = (this.data.grievances || []).filter(
          (g) => (g.rationCardNo || "").toLowerCase().trim() !== cardNo
        );
      }
      this.save();
    }
    return deleted;
  }

  // Distribution APIs
  public getDistributions(): RationDistribution[] {
    return this.data.distributions;
  }

  public getDistributionsByCustomer(customerId: string): RationDistribution[] {
    return this.data.distributions.filter((d) => d.customerId === customerId);
  }

  public getDistributionsByOfficer(officerId: string): RationDistribution[] {
    return this.data.distributions.filter((d) => d.areaOfficerId === officerId);
  }

  public getDistributionById(id: string): RationDistribution | undefined {
    return this.data.distributions.find((d) => d.id === id);
  }

  public createDistribution(dist: Omit<RationDistribution, "id" | "receiptNumber">): RationDistribution {
    const id = `dist-gen-${Date.now()}`;
    const receiptNumber = generateReceiptNumber();
    const newDist: RationDistribution = {
      ...dist,
      id,
      receiptNumber,
    };
    this.data.distributions.push(newDist);

    this.save();
    return newDist;
  }

  public deleteDistribution(id: string): boolean {
    if (!this.data.distributions) return false;
    const initialLen = this.data.distributions.length;
    this.data.distributions = this.data.distributions.filter((d) => d.id !== id);
    if (this.data.distributions.length < initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  public updateDistributionStatus(
    id: string,
    status: "pending" | "distributed" | "missed",
    distributedDate: string = "",
    shouldDeductStock: boolean = true
  ) {
    const dist = this.getDistributionById(id);
    if (dist) {
      const prevStatus = dist.status;

      if (status === "distributed" && prevStatus !== "distributed" && shouldDeductStock) {
        const deductRes = this.deductOfficerStock(dist.areaOfficerId, dist.items);
        if (!deductRes.success) {
          return { error: deductRes.error } as any;
        }
      }

      dist.status = status;
      dist.distributedDate = distributedDate || new Date().toISOString();

      if (status === "distributed") {
        if (!dist.receiptNumber || !dist.receiptNumber.startsWith("FGD-")) {
          dist.receiptNumber = generateReceiptNumber();
        }
      }

      this.save();
      return dist;
    }
    return null;
  }

  // Schedule APIs
  public getSchedules(): Schedule[] {
    return this.data.schedules.map((s) => ({
      ...s,
      endDate: s.endDate || s.scheduledDate,
      status: computeScheduleStatus(s),
    }));
  }

  public getSchedulesByOfficer(officerId: string): Schedule[] {
    return this.data.schedules
      .filter((s) => s.areaOfficerId === officerId)
      .map((s) => ({
        ...s,
        endDate: s.endDate || s.scheduledDate,
        status: computeScheduleStatus(s),
      }));
  }

  public createSchedule(sched: Omit<Schedule, "id">): Schedule {
    const id = `sched-gen-${Date.now()}`;
    const endDate = sched.endDate || sched.scheduledDate;
    const computedStatus = computeScheduleStatus({ ...sched, endDate });
    const newSched: Schedule = {
      ...sched,
      endDate,
      status: computedStatus,
      id,
    };
    this.data.schedules.push(newSched);
    this.save();
    return newSched;
  }

  public deleteSchedule(id: string, officerId?: string): boolean {
    const idx = this.data.schedules.findIndex(
      (s) => s.id === id && (!officerId || s.areaOfficerId === officerId)
    );
    if (idx !== -1) {
      this.data.schedules.splice(idx, 1);
      this.save();
      return true;
    }
    return false;
  }

  // Family Member Request APIs
  public getFamilyRequests(): FamilyMemberRequest[] {
    return this.data.familyRequests || [];
  }

  public getFamilyRequestsByCustomer(customerId: string): FamilyMemberRequest[] {
    return (this.data.familyRequests || []).filter((r) => r.customerId === customerId);
  }

  public getFamilyRequestsByOfficer(officerId: string): FamilyMemberRequest[] {
    return (this.data.familyRequests || []).filter((r) => r.areaOfficerId === officerId);
  }

  public getFamilyRequestById(id: string): FamilyMemberRequest | undefined {
    return (this.data.familyRequests || []).find((r) => r.id === id);
  }

  public createFamilyRequest(reqData: Omit<FamilyMemberRequest, "id">): FamilyMemberRequest {
    const id = `freq-gen-${Date.now()}`;
    const newReq: FamilyMemberRequest = {
      ...reqData,
      id,
    };
    if (!this.data.familyRequests) {
      this.data.familyRequests = [];
    }
    this.data.familyRequests.push(newReq);
    this.save();
    return newReq;
  }

  public deleteFamilyRequest(id: string): boolean {
    if (!this.data.familyRequests) return false;
    const initialLength = this.data.familyRequests.length;
    this.data.familyRequests = this.data.familyRequests.filter((r) => r.id !== id);
    if (this.data.familyRequests.length < initialLength) {
      this.save();
      return true;
    }
    return false;
  }

  public updateFamilyRequestStatus(
    id: string,
    status: "approved" | "rejected",
    officerNotes?: string
  ): FamilyMemberRequest | undefined {
    const reqItem = this.getFamilyRequestById(id);
    if (!reqItem) return undefined;

    reqItem.status = status;
    reqItem.reviewedAt = new Date().toISOString();
    if (officerNotes !== undefined) {
      reqItem.officerNotes = officerNotes;
    }

    if (status === "approved") {
      // Add member to customer's family members array
      const cust = this.getCustomerById(reqItem.customerId);
      if (cust) {
        const existingMembers = cust.familyMembers || [];
        // Check if already added to avoid duplicate
        const exists = existingMembers.some(
          (m) => m.name.toLowerCase() === reqItem.member.name.toLowerCase()
        );
        if (!exists) {
          cust.familyMembers.push({
            name: reqItem.member.name,
            age: reqItem.member.age,
            relation: reqItem.member.relation,
          });
        }
      }
    }

    this.save();
    return reqItem;
  }

  // Drive Request APIs
  public getDriveRequests(): DriveRequest[] {
    return this.data.driveRequests || [];
  }

  public getDriveRequestsByCustomer(customerId: string): DriveRequest[] {
    return (this.data.driveRequests || []).filter((r) => r.customerId === customerId);
  }

  public getDriveRequestsByOfficer(officerId: string): DriveRequest[] {
    return (this.data.driveRequests || []).filter((r) => r.areaOfficerId === officerId);
  }

  public getDriveRequestById(id: string): DriveRequest | undefined {
    return (this.data.driveRequests || []).find((r) => r.id === id);
  }

  public createDriveRequest(reqData: Omit<DriveRequest, "id">): DriveRequest {
    const id = `dreq-${Date.now()}`;
    const newReq: DriveRequest = {
      ...reqData,
      id,
    };
    if (!this.data.driveRequests) {
      this.data.driveRequests = [];
    }
    this.data.driveRequests.push(newReq);
    this.save();
    return newReq;
  }

  public updateDriveRequestStatus(
    id: string,
    status: DriveRequest["status"],
    officerNotes?: string
  ): (DriveRequest & { error?: string }) | undefined {
    const reqItem = this.getDriveRequestById(id);
    if (!reqItem) return undefined;

    const prevStatus = reqItem.status;

    // If marked "Ration Collected" and wasn't already marked, check & deduct stock first
    if (status === "Ration Collected" && prevStatus !== "Ration Collected") {
      const cust = this.getCustomerById(reqItem.customerId);
      if (cust) {
        const familySize = cust.familyMembers?.length || 1;
        const items = {
          rice: cust.rationAllotment.rice * familySize,
          wheat: cust.rationAllotment.wheat * familySize,
          fingerMillet: cust.rationAllotment.fingerMillet * familySize,
        };

        const deductRes = this.deductOfficerStock(reqItem.areaOfficerId, items);
        if (!deductRes.success) {
          return { ...reqItem, error: deductRes.error };
        }

        let dist = (this.data.distributions || []).find(
          (d) => d.customerId === cust.id && d.month === reqItem.scheduleMonth && d.year === reqItem.scheduleYear
        );

        const monthName = reqItem.scheduleMonth || "";
        const mLower = monthName.toLowerCase().trim();
        let targetDate = new Date().toISOString().split("T")[0];
        if (mLower === "july" || mLower === "jul") {
          targetDate = `${reqItem.scheduleYear || 2026}-07-12`;
        }

        if (!dist) {
          const receiptNumber = generateReceiptNumber();
          const distId = `dist-${Date.now()}`;
          dist = {
            id: distId,
            customerId: cust.id,
            customerName: cust.name,
            bplCardNumber: cust.bplCardNumber,
            areaOfficerId: reqItem.areaOfficerId,
            distributedDate: targetDate,
            month: reqItem.scheduleMonth,
            year: reqItem.scheduleYear,
            items,
            status: "distributed",
            receiptNumber,
          };
          this.data.distributions.push(dist);
        } else {
          dist.status = "distributed";
          dist.distributedDate = targetDate;
          if (!dist.receiptNumber || !dist.receiptNumber.startsWith("FGD-")) {
            dist.receiptNumber = generateReceiptNumber();
          }
        }
      }
    }

    reqItem.status = status;
    reqItem.updatedAt = new Date().toISOString();
    if (officerNotes !== undefined) {
      reqItem.officerNotes = officerNotes;
    }

    this.save();
    return reqItem;
  }

  public deleteDriveRequest(id: string): boolean {
    if (!this.data.driveRequests) return false;
    const initialLen = this.data.driveRequests.length;
    this.data.driveRequests = this.data.driveRequests.filter((r) => r.id !== id);
    if (this.data.driveRequests.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // BPL Applications APIs
  public getBPLApplications(): BPLApplication[] {
    return this.data.bplApplications || [];
  }

  public getBPLApplicationById(id: string): BPLApplication | undefined {
    return (this.data.bplApplications || []).find((a) => a.id === id || a.applicationNumber === id || a.bplCardNumber === id);
  }

  public createBPLApplication(appData: Omit<BPLApplication, "id" | "appliedAt" | "status"> & { status?: "pending" | "approved" | "rejected" }): BPLApplication {
    const id = `bpl-app-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newApp: BPLApplication = {
      ...appData,
      id,
      status: appData.status || "pending",
      appliedAt: new Date().toISOString(),
    };
    if (!this.data.bplApplications) {
      this.data.bplApplications = [];
    }
    this.data.bplApplications.unshift(newApp);
    this.save();
    return newApp;
  }

  public updateBPLApplicationStatus(
    id: string,
    status: "approved" | "rejected",
    rejectionReason?: string,
    officerNotes?: string
  ): BPLApplication | undefined {
    const appItem = this.getBPLApplicationById(id);
    if (!appItem) return undefined;

    appItem.status = status;
    appItem.reviewedAt = new Date().toISOString();
    if (rejectionReason !== undefined) appItem.rejectionReason = rejectionReason;
    if (officerNotes !== undefined) appItem.officerNotes = officerNotes;

    // Sync Customer Active Status if registered account exists
    const cust = this.data.customers.find(
      (c) =>
        c.bplCardNumber === appItem.bplCardNumber ||
        c.id === appItem.customerId ||
        (c.aadhaarNumber && c.aadhaarNumber === appItem.aadhaarNumber)
    );
    if (cust) {
      if (status === "approved") {
        cust.isActive = true;
      } else if (status === "rejected") {
        cust.isActive = false;
      }
      appItem.customerId = cust.id;
    }

    this.save();
    return appItem;
  }

  public deleteBPLApplication(id: string): boolean {
    if (!this.data.bplApplications) return false;
    const initialLen = this.data.bplApplications.length;
    this.data.bplApplications = this.data.bplApplications.filter(
      (a) => a.id !== id && a.applicationNumber !== id
    );
    const deleted = this.data.bplApplications.length < initialLen;
    if (deleted) {
      this.save();
    }
    return deleted;
  }

  // Grievance APIs
  public getGrievances(): Grievance[] {
    return this.data.grievances || [];
  }

  public getGrievancesByOfficerId(officerId: string): Grievance[] {
    return (this.data.grievances || []).filter((g) => g.officerId === officerId);
  }

  public getGrievancesByCustomer(cardNo: string, email: string): Grievance[] {
    const cardLower = (cardNo || "").toLowerCase().trim();
    const emailLower = (email || "").toLowerCase().trim();
    return (this.data.grievances || []).filter(
      (g) =>
        (cardLower && g.rationCardNo.toLowerCase().trim() === cardLower) ||
        (emailLower && g.email.toLowerCase().trim() === emailLower)
    );
  }

  public addGrievance(data: {
    citizenName: string;
    rationCardNo: string;
    email: string;
    phone?: string;
    officerId: string;
    category?: string;
    message: string;
  }): Grievance {
    this.data.grievances = this.data.grievances || [];
    const officer = this.getOfficerById(data.officerId);
    const randNum = Math.floor(1000 + Math.random() * 9000);
    const newGrievance: Grievance = {
      id: `grv-${Date.now()}`,
      ticketNumber: `GRV-${new Date().getFullYear()}-${randNum}`,
      citizenName: data.citizenName,
      rationCardNo: data.rationCardNo,
      email: data.email,
      phone: data.phone || "",
      officerId: data.officerId,
      officerName: officer ? officer.name : "Unassigned Area Officer",
      locality: officer ? `${officer.locality}` : "General Area",
      category: data.category || "General Grievance",
      message: data.message,
      status: "Pending",
      createdAt: new Date().toISOString(),
    };
    this.data.grievances.unshift(newGrievance);
    this.save();
    return newGrievance;
  }

  public updateGrievanceStatus(
    id: string,
    status: Grievance["status"],
    officerReply?: string
  ): Grievance | null {
    if (!this.data.grievances) return null;
    const grievance = this.data.grievances.find((g) => g.id === id || g.ticketNumber === id);
    if (!grievance) return null;

    grievance.status = status;
    if (officerReply !== undefined) {
      grievance.officerReply = officerReply;
    }
    grievance.updatedAt = new Date().toISOString();

    this.save();
    return grievance;
  }

  public deleteGrievance(id: string): boolean {
    if (!this.data.grievances) return false;
    const initialLen = this.data.grievances.length;
    this.data.grievances = this.data.grievances.filter((g) => g.id !== id && g.ticketNumber !== id);
    if (this.data.grievances.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }
}

export const db = new ResilientDatabase();
