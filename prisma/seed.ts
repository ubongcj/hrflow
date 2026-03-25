import { PrismaClient, Gender, MaritalStatus, EmploymentType, LeaveType, WorkMode, ExperienceLevel, JobStatus, ApplicationStage, LeaveStatus, ReviewStatus, TrainingStatus, NotificationType, AuditAction } from "@prisma/client";
import { hash } from "bcryptjs";
import {
  addDays,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  format,
  setHours,
  setMinutes,
  eachDayOfInterval,
  isWeekend,
} from "date-fns";
import dotenv from "dotenv";

dotenv.config();

const prisma = new PrismaClient();

// ============================================
// HELPERS
// ============================================

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomElements<T>(arr: T[], count: number): T[] {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

function generateEmployeeId(index: number): string {
  return `HRF-${String(index + 1).padStart(4, "0")}`;
}

function generatePhoneNumber(): string {
  const prefixes = ["0801", "0802", "0803", "0805", "0806", "0807", "0808", "0809", "0810", "0811", "0813", "0814", "0815", "0816", "0817", "0818", "0901", "0902", "0903", "0904", "0905", "0906", "0907", "0908", "0912", "0913", "0915", "0916"];
  return `${randomElement(prefixes)}${randomInt(1000000, 9999999)}`;
}

function generateTaxId(): string {
  return `${randomInt(10000000, 99999999)}-${randomInt(1000, 9999)}`;
}

function generatePensionId(): string {
  return `PEN${randomInt(100000000000, 999999999999)}`;
}

function generateNIN(): string {
  return `${randomInt(10000000000, 99999999999)}`;
}

function generateBankAccountNo(): string {
  return `${randomInt(1000000000, 9999999999)}`;
}

// ============================================
// DATA CONSTANTS
// ============================================

const NIGERIAN_MALE_FIRST_NAMES = [
  "Chukwuemeka", "Oluwaseun", "Babatunde", "Adebayo", "Chibueze",
  "Olumide", "Adekunle", "Obinna", "Ikechukwu", "Yusuf",
  "Oluwafemi", "Emeka", "Tunde", "Chinedu", "Abubakar",
  "Olalekan", "Nnamdi", "Segun", "Damilola", "Ifeanyi",
  "Kayode", "Uchenna", "Gbenga", "Abdullahi", "Femi",
  "Ebuka", "Tobi", "Kunle", "Chidi", "Ibrahim",
];

const NIGERIAN_FEMALE_FIRST_NAMES = [
  "Ngozi", "Aisha", "Folake", "Chidinma", "Oluwabunmi",
  "Adaobi", "Amina", "Toyin", "Ifeoma", "Fatima",
  "Oluwaseyi", "Chiamaka", "Funmilayo", "Halima", "Bukola",
  "Nneka", "Zainab", "Yetunde", "Onyinye", "Maryam",
  "Omolara", "Adaeze", "Khadijah", "Titilayo", "Ugochi",
];

const NIGERIAN_LAST_NAMES = [
  "Okonkwo", "Adeyemi", "Ibrahim", "Okafor", "Bakare",
  "Eze", "Mohammed", "Adeniyi", "Nwosu", "Ogunleye",
  "Uche", "Bello", "Oluwole", "Nwankwo", "Suleiman",
  "Afolabi", "Okwu", "Lawal", "Igwe", "Abdulrahman",
  "Adewale", "Onyeka", "Musa", "Obi", "Aliyu",
  "Akinola", "Umeh", "Garba", "Nnadi", "Oladipo",
  "Chukwuma", "Yusuf", "Adeola", "Nwachukwu", "Sanusi",
  "Okoro", "Bamidele", "Ojo", "Ibe", "Danjuma",
  "Ogbonna", "Salami", "Nwafor", "Olayinka", "Tanko",
  "Ejiofor", "Adenuga", "Usman", "Obi", "Dikko",
];

const NIGERIAN_STATES = [
  "Lagos", "Abuja FCT", "Rivers", "Oyo", "Kano",
  "Enugu", "Delta", "Anambra", "Ogun", "Edo",
  "Kaduna", "Imo", "Abia", "Cross River", "Ekiti",
];

const BANK_NAMES = [
  "Access Bank", "First Bank of Nigeria", "Guaranty Trust Bank",
  "United Bank for Africa", "Zenith Bank", "Stanbic IBTC Bank",
  "Fidelity Bank", "Union Bank of Nigeria", "Sterling Bank",
  "Ecobank Nigeria", "Wema Bank", "Polaris Bank",
];

const DEPARTMENTS_DATA = [
  {
    name: "Engineering",
    code: "ENG",
    description: "Software engineering and technical development",
    positions: [
      { title: "Junior Software Engineer", gradeLevel: "E1", minSalary: 150000, maxSalary: 400000 },
      { title: "Software Engineer", gradeLevel: "E2", minSalary: 400000, maxSalary: 800000 },
      { title: "Senior Software Engineer", gradeLevel: "E3", minSalary: 800000, maxSalary: 1500000 },
      { title: "Tech Lead", gradeLevel: "E4", minSalary: 1500000, maxSalary: 2000000 },
      { title: "Engineering Manager", gradeLevel: "M1", minSalary: 2000000, maxSalary: 2500000 },
    ],
  },
  {
    name: "Product",
    code: "PRD",
    description: "Product management and strategy",
    positions: [
      { title: "Associate Product Manager", gradeLevel: "P1", minSalary: 250000, maxSalary: 500000 },
      { title: "Product Manager", gradeLevel: "P2", minSalary: 500000, maxSalary: 1000000 },
      { title: "Senior Product Manager", gradeLevel: "P3", minSalary: 1000000, maxSalary: 1800000 },
      { title: "Head of Product", gradeLevel: "M1", minSalary: 1800000, maxSalary: 2500000 },
    ],
  },
  {
    name: "Design",
    code: "DSN",
    description: "User experience and visual design",
    positions: [
      { title: "UI Designer", gradeLevel: "D1", minSalary: 200000, maxSalary: 450000 },
      { title: "UX Designer", gradeLevel: "D2", minSalary: 350000, maxSalary: 700000 },
      { title: "Senior Product Designer", gradeLevel: "D3", minSalary: 700000, maxSalary: 1300000 },
      { title: "Design Lead", gradeLevel: "M1", minSalary: 1300000, maxSalary: 2000000 },
    ],
  },
  {
    name: "Human Resources",
    code: "HR",
    description: "People operations, recruitment, and employee relations",
    positions: [
      { title: "HR Assistant", gradeLevel: "H1", minSalary: 150000, maxSalary: 300000 },
      { title: "HR Specialist", gradeLevel: "H2", minSalary: 300000, maxSalary: 600000 },
      { title: "Senior HR Business Partner", gradeLevel: "H3", minSalary: 600000, maxSalary: 1200000 },
      { title: "HR Manager", gradeLevel: "M1", minSalary: 1200000, maxSalary: 2000000 },
    ],
  },
  {
    name: "Finance",
    code: "FIN",
    description: "Financial planning, accounting, and payroll",
    positions: [
      { title: "Accountant", gradeLevel: "F1", minSalary: 200000, maxSalary: 450000 },
      { title: "Senior Accountant", gradeLevel: "F2", minSalary: 450000, maxSalary: 800000 },
      { title: "Financial Analyst", gradeLevel: "F3", minSalary: 500000, maxSalary: 1000000 },
      { title: "Finance Manager", gradeLevel: "M1", minSalary: 1500000, maxSalary: 2200000 },
    ],
  },
  {
    name: "Marketing",
    code: "MKT",
    description: "Brand management, digital marketing, and communications",
    positions: [
      { title: "Marketing Associate", gradeLevel: "K1", minSalary: 180000, maxSalary: 350000 },
      { title: "Digital Marketing Specialist", gradeLevel: "K2", minSalary: 350000, maxSalary: 650000 },
      { title: "Senior Marketing Manager", gradeLevel: "K3", minSalary: 650000, maxSalary: 1200000 },
      { title: "Head of Marketing", gradeLevel: "M1", minSalary: 1500000, maxSalary: 2300000 },
    ],
  },
  {
    name: "Sales",
    code: "SAL",
    description: "Business development and revenue generation",
    positions: [
      { title: "Sales Representative", gradeLevel: "S1", minSalary: 180000, maxSalary: 400000 },
      { title: "Account Executive", gradeLevel: "S2", minSalary: 400000, maxSalary: 750000 },
      { title: "Senior Account Manager", gradeLevel: "S3", minSalary: 750000, maxSalary: 1300000 },
      { title: "Sales Manager", gradeLevel: "M1", minSalary: 1300000, maxSalary: 2000000 },
    ],
  },
  {
    name: "Operations",
    code: "OPS",
    description: "Business operations, logistics, and administration",
    positions: [
      { title: "Operations Associate", gradeLevel: "O1", minSalary: 150000, maxSalary: 350000 },
      { title: "Operations Specialist", gradeLevel: "O2", minSalary: 350000, maxSalary: 600000 },
      { title: "Senior Operations Analyst", gradeLevel: "O3", minSalary: 600000, maxSalary: 1100000 },
      { title: "Operations Manager", gradeLevel: "M1", minSalary: 1200000, maxSalary: 2000000 },
    ],
  },
];

const LEAVE_POLICIES: { leaveType: LeaveType; daysPerYear: number; carryOverLimit: number; minNoticeDays: number; maxConsecutive: number }[] = [
  { leaveType: "ANNUAL", daysPerYear: 20, carryOverLimit: 5, minNoticeDays: 7, maxConsecutive: 15 },
  { leaveType: "SICK", daysPerYear: 10, carryOverLimit: 0, minNoticeDays: 0, maxConsecutive: 10 },
  { leaveType: "MATERNITY", daysPerYear: 90, carryOverLimit: 0, minNoticeDays: 30, maxConsecutive: 90 },
  { leaveType: "PATERNITY", daysPerYear: 14, carryOverLimit: 0, minNoticeDays: 7, maxConsecutive: 14 },
  { leaveType: "UNPAID", daysPerYear: 30, carryOverLimit: 0, minNoticeDays: 14, maxConsecutive: 30 },
  { leaveType: "COMPASSIONATE", daysPerYear: 5, carryOverLimit: 0, minNoticeDays: 0, maxConsecutive: 5 },
  { leaveType: "STUDY", daysPerYear: 10, carryOverLimit: 0, minNoticeDays: 14, maxConsecutive: 10 },
];

const NIGERIAN_HOLIDAYS_2026 = [
  { name: "New Year's Day", date: new Date("2026-01-01") },
  { name: "Workers' Day", date: new Date("2026-05-01") },
  { name: "Democracy Day", date: new Date("2026-06-12") },
  { name: "Eid al-Fitr", date: new Date("2026-03-21") },
  { name: "Eid al-Fitr Holiday", date: new Date("2026-03-22") },
  { name: "Eid al-Adha", date: new Date("2026-05-28") },
  { name: "Eid al-Adha Holiday", date: new Date("2026-05-29") },
  { name: "Independence Day", date: new Date("2026-10-01") },
  { name: "Christmas Day", date: new Date("2026-12-25") },
  { name: "Boxing Day", date: new Date("2026-12-26") },
];

// ============================================
// PAYROLL CALCULATION HELPERS
// ============================================

interface TaxBracket {
  min: number;
  max: number | null;
  rate: number;
}

function calculatePAYE(annualTaxableIncome: number): number {
  const brackets: TaxBracket[] = [
    { min: 0, max: 300000, rate: 7 },
    { min: 300001, max: 600000, rate: 11 },
    { min: 600001, max: 1100000, rate: 15 },
    { min: 1100001, max: 1600000, rate: 19 },
    { min: 1600001, max: 3200000, rate: 21 },
    { min: 3200001, max: null, rate: 24 },
  ];

  let tax = 0;
  let remaining = annualTaxableIncome;

  for (const bracket of brackets) {
    if (remaining <= 0) break;
    const bracketMax = bracket.max ? bracket.max - bracket.min + 1 : remaining;
    const taxable = Math.min(remaining, bracketMax);
    tax += taxable * (bracket.rate / 100);
    remaining -= taxable;
  }

  return Math.round(tax / 12); // Monthly PAYE
}

// ============================================
// MAIN SEED FUNCTION
// ============================================

async function main() {
  console.log("🌱 Starting seed...\n");

  // Clean existing data (in reverse dependency order)
  console.log("🧹 Cleaning existing data...");
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.message.deleteMany();
  await prisma.trainingAssignment.deleteMany();
  await prisma.training.deleteMany();
  await prisma.goal.deleteMany();
  await prisma.performanceReview.deleteMany();
  await prisma.onboardingChecklist.deleteMany();
  await prisma.offboardingChecklist.deleteMany();
  await prisma.document.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.leaveBalance.deleteMany();
  await prisma.payrollItem.deleteMany();
  await prisma.payrollRun.deleteMany();
  await prisma.loan.deleteMany();
  await prisma.interview.deleteMany();
  await prisma.applicationDocument.deleteMany();
  await prisma.offerLetter.deleteMany();
  await prisma.application.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.job.deleteMany();
  await prisma.education.deleteMany();
  await prisma.workHistory.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.position.deleteMany();
  await prisma.department.deleteMany();
  await prisma.leavePolicy.deleteMany();
  await prisma.payrollSettings.deleteMany();
  await prisma.emailTemplate.deleteMany();
  await prisma.integration.deleteMany();
  await prisma.company.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.savedReport.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.user.deleteMany();
  console.log("✅ Cleaned existing data\n");

  // ============================================
  // 1. CREATE COMPANY
  // ============================================
  console.log("🏢 Creating company...");
  const company = await prisma.company.create({
    data: {
      name: "HRFlow Technologies",
      website: "https://hrflow.ng",
      email: "info@hrflow.ng",
      phone: "+234 1 234 5678",
      address: "42 Admiralty Way, Lekki Phase 1",
      city: "Lagos",
      state: "Lagos",
      country: "Nigeria",
      postalCode: "100001",
      taxId: "TIN-12345678-0001",
      registrationNo: "RC-1234567",
      currency: "NGN",
      timezone: "Africa/Lagos",
      fiscalYearStart: 1,
    },
  });
  console.log(`✅ Company: ${company.name}\n`);

  // ============================================
  // 2. CREATE PAYROLL SETTINGS
  // ============================================
  console.log("💰 Creating payroll settings...");
  await prisma.payrollSettings.create({
    data: {
      companyId: company.id,
      payFrequency: "MONTHLY",
      payDay: 25,
      pensionRate: 8.0,
      employerPensionRate: 10.0,
      nhfRate: 2.5,
      nhisRate: 5.0,
      overtimeMultiplier: 1.5,
      weekendMultiplier: 2.0,
      holidayMultiplier: 2.0,
      taxBrackets: [
        { min: 0, max: 300000, rate: 7 },
        { min: 300001, max: 600000, rate: 11 },
        { min: 600001, max: 1100000, rate: 15 },
        { min: 1100001, max: 1600000, rate: 19 },
        { min: 1600001, max: 3200000, rate: 21 },
        { min: 3200001, max: null, rate: 24 },
      ],
      thirteenthMonth: true,
      gratuityEnabled: false,
    },
  });
  console.log("✅ Payroll settings created\n");

  // ============================================
  // 3. CREATE LEAVE POLICIES
  // ============================================
  console.log("📋 Creating leave policies...");
  for (const policy of LEAVE_POLICIES) {
    await prisma.leavePolicy.create({
      data: {
        companyId: company.id,
        leaveType: policy.leaveType,
        daysPerYear: policy.daysPerYear,
        carryOverLimit: policy.carryOverLimit,
        requiresApproval: true,
        minNoticeDays: policy.minNoticeDays,
        maxConsecutive: policy.maxConsecutive,
        isActive: true,
      },
    });
  }
  console.log(`✅ ${LEAVE_POLICIES.length} leave policies created\n`);

  // ============================================
  // 4. CREATE DEPARTMENTS AND POSITIONS
  // ============================================
  console.log("🏗️ Creating departments and positions...");
  const departmentMap: Record<string, { id: string; positions: { id: string; title: string; minSalary: number; maxSalary: number }[] }> = {};

  for (const deptData of DEPARTMENTS_DATA) {
    const dept = await prisma.department.create({
      data: {
        companyId: company.id,
        name: deptData.name,
        code: deptData.code,
        description: deptData.description,
        isActive: true,
      },
    });

    const positions = [];
    for (const posData of deptData.positions) {
      const pos = await prisma.position.create({
        data: {
          departmentId: dept.id,
          title: posData.title,
          gradeLevel: posData.gradeLevel,
          minSalary: posData.minSalary,
          maxSalary: posData.maxSalary,
          isActive: true,
        },
      });
      positions.push({ id: pos.id, title: pos.title, minSalary: posData.minSalary, maxSalary: posData.maxSalary });
    }

    departmentMap[deptData.name] = { id: dept.id, positions };
  }
  console.log(`✅ ${DEPARTMENTS_DATA.length} departments with positions created\n`);

  // ============================================
  // 5. CREATE SUPER ADMIN USER
  // ============================================
  console.log("👤 Creating super admin...");
  const hashedAdminPassword = await hash("Admin@123", 12);
  const adminUser = await prisma.user.create({
    data: {
      email: "admin@hrflow.com",
      password: hashedAdminPassword,
      firstName: "System",
      lastName: "Administrator",
      role: "SUPER_ADMIN",
      isActive: true,
      emailVerified: new Date(),
      phone: "+2348012345678",
    },
  });

  const hrDept = departmentMap["Human Resources"];
  const hrManagerPosition = hrDept.positions.find((p) => p.title === "HR Manager")!;

  const adminEmployee = await prisma.employee.create({
    data: {
      userId: adminUser.id,
      employeeId: generateEmployeeId(0),
      departmentId: hrDept.id,
      positionId: hrManagerPosition.id,
      firstName: "System",
      lastName: "Administrator",
      gender: "MALE",
      maritalStatus: "MARRIED",
      nationality: "Nigerian",
      stateOfOrigin: "Lagos",
      address: "42 Admiralty Way, Lekki Phase 1",
      city: "Lagos",
      state: "Lagos",
      country: "Nigeria",
      workEmail: "admin@hrflow.com",
      phone: "+2348012345678",
      employmentStatus: "ACTIVE",
      employmentType: "FULL_TIME",
      hireDate: new Date("2023-01-02"),
      confirmationDate: new Date("2023-04-02"),
      bankName: "Guaranty Trust Bank",
      bankAccountNo: "0123456789",
      bankSortCode: "058",
      taxId: generateTaxId(),
      pensionId: generatePensionId(),
      ninNumber: generateNIN(),
      basicSalary: 2000000,
      housingAllowance: 500000,
      transportAllowance: 200000,
      medicalAllowance: 150000,
    },
  });
  console.log(`✅ Super Admin: ${adminUser.email}\n`);

  // ============================================
  // 6. CREATE 50 SAMPLE EMPLOYEES
  // ============================================
  console.log("👥 Creating 50 sample employees...");

  const employmentTypes: EmploymentType[] = ["FULL_TIME", "FULL_TIME", "FULL_TIME", "FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"];
  const maritalStatuses: MaritalStatus[] = ["SINGLE", "MARRIED", "DIVORCED", "SINGLE", "MARRIED", "SINGLE", "MARRIED"];
  const genders: Gender[] = ["MALE", "FEMALE"];

  // Distribute employees across departments
  const deptNames = Object.keys(departmentMap);
  const deptDistribution = [
    { dept: "Engineering", count: 12 },
    { dept: "Product", count: 5 },
    { dept: "Design", count: 5 },
    { dept: "Human Resources", count: 5 },
    { dept: "Finance", count: 5 },
    { dept: "Marketing", count: 6 },
    { dept: "Sales", count: 7 },
    { dept: "Operations", count: 5 },
  ];

  const allEmployees: { id: string; userId: string; departmentId: string; firstName: string; lastName: string; positionTitle: string; departmentName: string; basicSalary: number; housingAllowance: number; transportAllowance: number; medicalAllowance: number; bankName: string; bankAccountNo: string; bankSortCode: string }[] = [];

  // Store managers per department (first employee of each dept with manager position)
  const departmentManagers: Record<string, string> = {};

  let employeeIndex = 1;
  const hashedEmployeePassword = await hash("Employee@123", 12);

  for (const { dept, count } of deptDistribution) {
    const deptInfo = departmentMap[dept];

    for (let i = 0; i < count; i++) {
      const gender = randomElement(genders);
      const firstName = gender === "MALE"
        ? randomElement(NIGERIAN_MALE_FIRST_NAMES)
        : randomElement(NIGERIAN_FEMALE_FIRST_NAMES);
      const lastName = NIGERIAN_LAST_NAMES[employeeIndex % NIGERIAN_LAST_NAMES.length];
      const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${employeeIndex}@hrflow.com`;

      // First employee of each dept gets manager position, rest get random non-manager positions
      let position;
      if (i === 0) {
        // Manager position (last one in the list)
        position = deptInfo.positions[deptInfo.positions.length - 1];
      } else {
        // Random non-manager position
        const nonManagerPositions = deptInfo.positions.slice(0, -1);
        position = randomElement(nonManagerPositions);
      }

      const basicSalary = randomInt(position.minSalary, position.maxSalary);
      const housingAllowance = Math.round(basicSalary * 0.25);
      const transportAllowance = Math.round(basicSalary * 0.1);
      const medicalAllowance = Math.round(basicSalary * 0.075);

      const maritalStatus = randomElement(maritalStatuses);
      const employmentType = i === 0 ? "FULL_TIME" : randomElement(employmentTypes);
      const stateOfOrigin = randomElement(NIGERIAN_STATES);
      const bankName = randomElement(BANK_NAMES);
      const bankAccountNo = generateBankAccountNo();

      const hireDate = new Date(
        randomInt(2022, 2025),
        randomInt(0, 11),
        randomInt(1, 28)
      );
      const confirmationDate = addMonths(hireDate, 3);
      const isRecentHire = hireDate > subMonths(new Date(), 2);

      const role = i === 0 ? "DEPARTMENT_MANAGER" : "EMPLOYEE";

      const user = await prisma.user.create({
        data: {
          email,
          password: hashedEmployeePassword,
          firstName,
          lastName,
          role,
          isActive: true,
          emailVerified: new Date(),
          phone: generatePhoneNumber(),
        },
      });

      const managerId = i > 0 && departmentManagers[dept] ? departmentManagers[dept] : undefined;

      const employee = await prisma.employee.create({
        data: {
          userId: user.id,
          employeeId: generateEmployeeId(employeeIndex),
          departmentId: deptInfo.id,
          positionId: position.id,
          managerId,
          firstName,
          lastName,
          middleName: randomInt(1, 3) === 1 ? randomElement(NIGERIAN_MALE_FIRST_NAMES) : undefined,
          dateOfBirth: new Date(randomInt(1980, 2000), randomInt(0, 11), randomInt(1, 28)),
          gender,
          maritalStatus,
          nationality: "Nigerian",
          stateOfOrigin,
          address: `${randomInt(1, 100)} ${randomElement(["Broad Street", "Adeola Odeku Street", "Allen Avenue", "Awolowo Road", "Herbert Macaulay Way", "Bode Thomas Street", "Ozumba Mbadiwe Road", "Ikorodu Road", "Apapa Road", "Victoria Island"])}`,
          city: randomElement(["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Kano"]),
          state: stateOfOrigin,
          country: "Nigeria",
          personalEmail: `${firstName.toLowerCase()}${randomInt(1, 999)}@gmail.com`,
          workEmail: email,
          phone: generatePhoneNumber(),
          alternatePhone: randomInt(1, 3) === 1 ? generatePhoneNumber() : undefined,
          emergencyName: `${randomElement(NIGERIAN_MALE_FIRST_NAMES)} ${lastName}`,
          emergencyPhone: generatePhoneNumber(),
          emergencyRelation: randomElement(["Spouse", "Parent", "Sibling", "Friend"]),
          employmentStatus: "ACTIVE",
          employmentType,
          hireDate,
          confirmationDate: isRecentHire ? undefined : confirmationDate,
          probationEndDate: isRecentHire ? addMonths(hireDate, 3) : undefined,
          bankName,
          bankAccountNo,
          bankSortCode: String(randomInt(100, 999)),
          taxId: generateTaxId(),
          pensionId: generatePensionId(),
          nhfId: `NHF${randomInt(1000000, 9999999)}`,
          nhisId: `NHIS${randomInt(1000000, 9999999)}`,
          ninNumber: generateNIN(),
          basicSalary,
          housingAllowance,
          transportAllowance,
          medicalAllowance,
        },
      });

      if (i === 0) {
        departmentManagers[dept] = employee.id;
      }

      allEmployees.push({
        id: employee.id,
        userId: user.id,
        departmentId: deptInfo.id,
        firstName,
        lastName,
        positionTitle: position.title,
        departmentName: dept,
        basicSalary,
        housingAllowance,
        transportAllowance,
        medicalAllowance,
        bankName,
        bankAccountNo,
        bankSortCode: String(randomInt(100, 999)),
      });

      employeeIndex++;
    }
  }

  // Update departments with managers
  for (const [deptName, managerId] of Object.entries(departmentManagers)) {
    await prisma.department.update({
      where: { id: departmentMap[deptName].id },
      data: { managerId },
    });
  }

  console.log(`✅ ${allEmployees.length} employees created\n`);

  // ============================================
  // 7. CREATE LEAVE BALANCES
  // ============================================
  console.log("🏖️ Creating leave balances...");
  const currentYear = new Date().getFullYear();
  const leaveTypes: LeaveType[] = ["ANNUAL", "SICK", "MATERNITY", "PATERNITY", "UNPAID", "COMPASSIONATE", "STUDY"];
  const leaveDays: Record<string, number> = {
    ANNUAL: 20, SICK: 10, MATERNITY: 90, PATERNITY: 14, UNPAID: 30, COMPASSIONATE: 5, STUDY: 10,
  };

  for (const emp of allEmployees) {
    for (const lt of leaveTypes) {
      const entitled = leaveDays[lt];
      const used = lt === "ANNUAL" ? randomInt(0, 8) : lt === "SICK" ? randomInt(0, 3) : 0;
      await prisma.leaveBalance.create({
        data: {
          employeeId: emp.id,
          leaveType: lt,
          year: currentYear,
          entitled,
          used,
          carriedOver: lt === "ANNUAL" ? randomInt(0, 3) : 0,
          pending: lt === "ANNUAL" && used < 5 ? randomInt(0, 2) : 0,
        },
      });
    }
  }
  // Admin leave balances
  for (const lt of leaveTypes) {
    await prisma.leaveBalance.create({
      data: {
        employeeId: adminEmployee.id,
        leaveType: lt,
        year: currentYear,
        entitled: leaveDays[lt],
        used: 0,
        carriedOver: 0,
        pending: 0,
      },
    });
  }
  console.log("✅ Leave balances created\n");

  // ============================================
  // 8. CREATE JOB POSTINGS
  // ============================================
  console.log("📢 Creating job postings...");
  const jobPostings: { title: string; dept: string; level: ExperienceLevel; mode: WorkMode; status: JobStatus; minSalary: number; maxSalary: number; desc: string }[] = [
    { title: "Senior Full-Stack Developer", dept: "Engineering", level: "SENIOR", mode: "HYBRID", status: "PUBLISHED", minSalary: 1200000, maxSalary: 2000000, desc: "We are looking for an experienced Full-Stack Developer proficient in Next.js, React, Node.js, and PostgreSQL to join our engineering team. You will design, develop, and maintain scalable web applications that power our HR platform. The ideal candidate has 5+ years of experience building production systems and a passion for clean, maintainable code." },
    { title: "Product Designer", dept: "Design", level: "MID", mode: "REMOTE", status: "PUBLISHED", minSalary: 500000, maxSalary: 1000000, desc: "Join our design team to create intuitive and beautiful user experiences for HRFlow. You will work closely with product managers and engineers to design features from concept to delivery. We need someone with strong Figma skills, a solid understanding of design systems, and experience designing B2B SaaS products." },
    { title: "DevOps Engineer", dept: "Engineering", level: "SENIOR", mode: "REMOTE", status: "PUBLISHED", minSalary: 1500000, maxSalary: 2200000, desc: "We need a DevOps Engineer to manage our cloud infrastructure, CI/CD pipelines, and deployment workflows. You will work with AWS, Docker, Kubernetes, and Terraform. Experience with monitoring, alerting, and incident response is essential." },
    { title: "HR Business Partner", dept: "Human Resources", level: "MID", mode: "ON_SITE", status: "PUBLISHED", minSalary: 600000, maxSalary: 1000000, desc: "We are seeking an HR Business Partner to support our growing teams. You will handle employee relations, performance management, and talent development. Strong knowledge of Nigerian labour law and HR best practices is required." },
    { title: "Data Analyst", dept: "Engineering", level: "MID", mode: "HYBRID", status: "PUBLISHED", minSalary: 500000, maxSalary: 900000, desc: "Analyse workforce data to provide insights that drive people decisions. You will build dashboards, generate reports, and work with stakeholders across the business to identify trends. SQL, Python, and BI tools experience required." },
    { title: "Sales Development Representative", dept: "Sales", level: "ENTRY", mode: "ON_SITE", status: "DRAFT", minSalary: 200000, maxSalary: 400000, desc: "Help us grow our client base by identifying and qualifying leads. You will conduct outbound prospecting, schedule demos, and work closely with Account Executives to build a robust sales pipeline. Great opportunity for ambitious individuals starting their sales career." },
    { title: "Content Marketing Manager", dept: "Marketing", level: "MID", mode: "HYBRID", status: "DRAFT", minSalary: 500000, maxSalary: 900000, desc: "Lead our content strategy across blog, social media, and email channels. You will create compelling content that establishes HRFlow as a thought leader in the HR tech space. Experience with B2B content marketing and SEO is essential." },
    { title: "Financial Controller", dept: "Finance", level: "LEAD", mode: "ON_SITE", status: "PUBLISHED", minSalary: 1500000, maxSalary: 2500000, desc: "Oversee all accounting operations including financial reporting, budgeting, and tax compliance. You will manage a team of accountants and ensure adherence to IFRS standards. ICAN or ACCA qualification required." },
    { title: "Junior Frontend Developer", dept: "Engineering", level: "ENTRY", mode: "ON_SITE", status: "CLOSED", minSalary: 200000, maxSalary: 450000, desc: "We are looking for a Junior Frontend Developer eager to learn and grow. You will work with React, TypeScript, and Tailwind CSS under the mentorship of senior engineers. A portfolio demonstrating HTML, CSS, and JavaScript skills is required." },
    { title: "Operations Coordinator", dept: "Operations", level: "ENTRY", mode: "ON_SITE", status: "CLOSED", minSalary: 180000, maxSalary: 350000, desc: "Coordinate day-to-day operational activities including facility management, procurement, and vendor relations. Strong organizational skills and attention to detail are essential. Fresh graduates with relevant internship experience are encouraged to apply." },
  ];

  const createdJobs: { id: string; title: string; departmentId: string }[] = [];

  for (let i = 0; i < jobPostings.length; i++) {
    const jp = jobPostings[i];
    const deptInfo = departmentMap[jp.dept];
    const slug = jp.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

    const job = await prisma.job.create({
      data: {
        departmentId: deptInfo.id,
        title: jp.title,
        slug: `${slug}-${Date.now()}-${i}`,
        description: jp.desc,
        requirements: [
          "Minimum of 2 years relevant experience",
          "Strong communication and teamwork skills",
          "Proficiency in relevant tools and technologies",
          "Bachelor's degree in a related field",
        ],
        benefits: [
          "Competitive salary",
          "Health insurance (HMO)",
          "Pension contributions",
          "Annual leave (20 days)",
          "Learning and development budget",
          "Flexible work arrangements",
        ],
        location: "Lagos, Nigeria",
        workMode: jp.mode,
        experienceLevel: jp.level,
        salaryMin: jp.minSalary,
        salaryMax: jp.maxSalary,
        currency: "NGN",
        showSalary: randomInt(0, 1) === 1,
        positions: randomInt(1, 3),
        status: jp.status,
        publishedAt: jp.status === "PUBLISHED" ? subMonths(new Date(), randomInt(0, 2)) : undefined,
        closingDate: jp.status === "CLOSED" ? subMonths(new Date(), 1) : addMonths(new Date(), 2),
        createdBy: adminUser.id,
      },
    });

    createdJobs.push({ id: job.id, title: job.title, departmentId: deptInfo.id });
  }
  console.log(`✅ ${createdJobs.length} job postings created\n`);

  // ============================================
  // 9. CREATE CANDIDATES AND APPLICATIONS
  // ============================================
  console.log("📝 Creating candidates and applications...");
  const candidateNames = [
    { first: "Oluwadamilare", last: "Adekunle", gender: "MALE" },
    { first: "Chioma", last: "Ugwu", gender: "FEMALE" },
    { first: "Bashir", last: "Abdullahi", gender: "MALE" },
    { first: "Adesola", last: "Bamgbose", gender: "FEMALE" },
    { first: "Chukwudi", last: "Obi", gender: "MALE" },
    { first: "Halima", last: "Bello", gender: "FEMALE" },
    { first: "Oluwatosin", last: "Adeleke", gender: "MALE" },
    { first: "Nneka", last: "Okafor", gender: "FEMALE" },
    { first: "Musa", last: "Garba", gender: "MALE" },
    { first: "Folashade", last: "Ogundimu", gender: "FEMALE" },
    { first: "Emeka", last: "Nnamdi", gender: "MALE" },
    { first: "Aisha", last: "Lawal", gender: "FEMALE" },
    { first: "Tochukwu", last: "Eze", gender: "MALE" },
    { first: "Bukola", last: "Afolabi", gender: "FEMALE" },
    { first: "Idris", last: "Suleiman", gender: "MALE" },
    { first: "Yetunde", last: "Olayinka", gender: "FEMALE" },
    { first: "Obiora", last: "Nwankwo", gender: "MALE" },
    { first: "Amara", last: "Igwe", gender: "FEMALE" },
    { first: "Abdulmalik", last: "Danjuma", gender: "MALE" },
    { first: "Omolola", last: "Bakare", gender: "FEMALE" },
  ];

  const stages: ApplicationStage[] = ["NEW", "SCREENED", "INTERVIEW", "OFFER", "HIRED", "REJECTED", "WITHDRAWN"];
  const publishedJobs = createdJobs.filter((_, i) => jobPostings[i].status === "PUBLISHED");

  const hashedCandidatePassword = await hash("Candidate@123", 12);

  for (let i = 0; i < 20; i++) {
    const cn = candidateNames[i];
    const candidateEmail = `${cn.first.toLowerCase()}.${cn.last.toLowerCase()}@gmail.com`;

    const candidateUser = await prisma.user.create({
      data: {
        email: candidateEmail,
        password: hashedCandidatePassword,
        firstName: cn.first,
        lastName: cn.last,
        role: "CANDIDATE",
        isActive: true,
        emailVerified: new Date(),
      },
    });

    const candidate = await prisma.candidate.create({
      data: {
        userId: candidateUser.id,
        firstName: cn.first,
        lastName: cn.last,
        email: candidateEmail,
        phone: generatePhoneNumber(),
        source: randomElement(["LinkedIn", "Indeed", "Company Website", "Referral", "Jobberman"]),
        aiScore: parseFloat((Math.random() * 40 + 60).toFixed(1)),
      },
    });

    const job = randomElement(publishedJobs);
    const stage = randomElement(stages);

    await prisma.application.create({
      data: {
        jobId: job.id,
        candidateId: candidate.id,
        stage,
        coverLetter: `I am writing to express my strong interest in the ${job.title} position at HRFlow Technologies. With my background in ${randomElement(["software engineering", "product management", "data analysis", "human resources", "finance", "marketing"])}, I believe I would be a valuable addition to your team. I am passionate about building tools that improve the employee experience and am excited about the opportunity to contribute to your mission.`,
        aiScore: parseFloat((Math.random() * 40 + 60).toFixed(1)),
        aiNotes: `Candidate shows ${randomElement(["strong", "moderate", "excellent"])} alignment with role requirements. ${randomElement(["Technical skills match well.", "Communication skills are outstanding.", "Relevant industry experience noted.", "Leadership potential identified."])}`,
        appliedAt: subMonths(new Date(), randomInt(0, 2)),
      },
    });
  }
  console.log(`✅ 20 candidates and applications created\n`);

  // ============================================
  // 10. CREATE PAYROLL RUNS (LAST 5 MONTHS)
  // ============================================
  console.log("💵 Creating payroll runs...");
  const now = new Date();

  for (let monthOffset = 5; monthOffset >= 1; monthOffset--) {
    const payMonth = subMonths(now, monthOffset);
    const periodStart = startOfMonth(payMonth);
    const periodEnd = endOfMonth(payMonth);
    const periodStr = format(payMonth, "yyyy-MM");
    const payDate = new Date(payMonth.getFullYear(), payMonth.getMonth(), 25);

    let totalGross = 0;
    let totalNet = 0;
    let totalTax = 0;
    let totalPension = 0;
    let totalNhf = 0;
    let totalNhis = 0;

    const payrollRun = await prisma.payrollRun.create({
      data: {
        period: periodStr,
        startDate: periodStart,
        endDate: periodEnd,
        payDate,
        status: monthOffset === 1 ? "COMPLETED" : "PAID",
        processedBy: adminUser.id,
        processedAt: payDate,
        approvedBy: adminUser.id,
        approvedAt: payDate,
        employeeCount: allEmployees.length + 1,
      },
    });

    const allEmpsWithAdmin = [
      {
        id: adminEmployee.id,
        basicSalary: 2000000,
        housingAllowance: 500000,
        transportAllowance: 200000,
        medicalAllowance: 150000,
        bankName: "Guaranty Trust Bank",
        bankAccountNo: "0123456789",
        bankSortCode: "058",
      },
      ...allEmployees.map((e) => ({
        id: e.id,
        basicSalary: e.basicSalary,
        housingAllowance: e.housingAllowance,
        transportAllowance: e.transportAllowance,
        medicalAllowance: e.medicalAllowance,
        bankName: e.bankName,
        bankAccountNo: e.bankAccountNo,
        bankSortCode: e.bankSortCode,
      })),
    ];

    for (const emp of allEmpsWithAdmin) {
      const gross = emp.basicSalary + emp.housingAllowance + emp.transportAllowance + emp.medicalAllowance;
      const pensionContribution = Math.round(emp.basicSalary * 0.08);
      const employerPension = Math.round(emp.basicSalary * 0.10);
      const nhf = Math.round(emp.basicSalary * 0.025);
      const nhis = Math.round(gross * 0.05);

      // CRA (Consolidated Relief Allowance) = max(1% gross, 200000) + 20% gross
      const cra = Math.max(gross * 0.01 * 12, 200000) + gross * 0.2 * 12;
      const annualTaxableIncome = Math.max(0, gross * 12 - cra - pensionContribution * 12 - nhf * 12);
      const paye = calculatePAYE(annualTaxableIncome);

      const totalDeductions = paye + pensionContribution + nhf + nhis;
      const netPay = gross - totalDeductions;

      totalGross += gross;
      totalNet += netPay;
      totalTax += paye;
      totalPension += pensionContribution;
      totalNhf += nhf;
      totalNhis += nhis;

      await prisma.payrollItem.create({
        data: {
          payrollRunId: payrollRun.id,
          employeeId: emp.id,
          basicSalary: emp.basicSalary,
          housingAllowance: emp.housingAllowance,
          transportAllowance: emp.transportAllowance,
          medicalAllowance: emp.medicalAllowance,
          otherAllowances: 0,
          overtime: 0,
          grossPay: gross,
          taxableIncome: annualTaxableIncome / 12,
          paye,
          pension: pensionContribution,
          employerPension,
          nhf,
          nhis,
          otherDeductions: 0,
          loanDeduction: 0,
          totalDeductions,
          netPay,
          bankName: emp.bankName,
          bankAccountNo: emp.bankAccountNo,
          bankSortCode: emp.bankSortCode,
        },
      });
    }

    await prisma.payrollRun.update({
      where: { id: payrollRun.id },
      data: {
        totalGross,
        totalNet,
        totalTax,
        totalPension,
        totalNhf,
        totalNhis,
      },
    });
  }
  console.log("✅ 5 payroll runs created\n");

  // ============================================
  // 11. CREATE ATTENDANCE RECORDS (CURRENT MONTH)
  // ============================================
  console.log("⏰ Creating attendance records...");
  const currentMonthStart = startOfMonth(now);
  const today = now;
  const workDays = eachDayOfInterval({ start: currentMonthStart, end: today }).filter(
    (d) => !isWeekend(d)
  );

  // Create attendance for first 20 employees to keep it manageable
  const attendanceEmployees = allEmployees.slice(0, 20);

  for (const emp of attendanceEmployees) {
    for (const day of workDays) {
      const status = randomInt(1, 20) <= 17 ? "PRESENT" : randomElement(["LATE", "ABSENT", "HALF_DAY"]);
      const clockIn = status === "ABSENT" ? undefined : setMinutes(setHours(day, status === "LATE" ? randomInt(9, 10) : 8), randomInt(0, 30));
      const clockOut = status === "ABSENT" ? undefined : status === "HALF_DAY" ? setMinutes(setHours(day, 13), randomInt(0, 30)) : setMinutes(setHours(day, randomInt(17, 19)), randomInt(0, 59));
      const hoursWorked = clockIn && clockOut ? Math.round((clockOut.getTime() - clockIn.getTime()) / 3600000 * 10) / 10 : undefined;
      const overtime = hoursWorked && hoursWorked > 8 ? Math.round((hoursWorked - 8) * 10) / 10 : 0;

      await prisma.attendance.create({
        data: {
          employeeId: emp.id,
          date: day,
          clockIn,
          clockOut,
          status: status as any,
          hoursWorked,
          overtime,
          approved: true,
          ipAddress: `192.168.1.${randomInt(2, 254)}`,
        },
      });
    }
  }
  console.log(`✅ Attendance records created for ${attendanceEmployees.length} employees\n`);

  // ============================================
  // 12. CREATE LEAVE REQUESTS
  // ============================================
  console.log("🏝️ Creating leave requests...");
  const leaveStatuses: LeaveStatus[] = ["PENDING", "MANAGER_APPROVED", "HR_APPROVED", "REJECTED", "CANCELLED"];

  for (let i = 0; i < 15; i++) {
    const emp = randomElement(allEmployees);
    const leaveType = randomElement<LeaveType>(["ANNUAL", "SICK", "COMPASSIONATE"]);
    const startDate = addDays(now, randomInt(-30, 30));
    const totalDays = leaveType === "ANNUAL" ? randomInt(3, 10) : leaveType === "SICK" ? randomInt(1, 5) : randomInt(1, 3);
    const endDate = addDays(startDate, totalDays - 1);
    const status = randomElement(leaveStatuses);
    const managerId = departmentManagers[emp.departmentName];

    await prisma.leaveRequest.create({
      data: {
        employeeId: emp.id,
        leaveType,
        startDate,
        endDate,
        totalDays,
        reason: leaveType === "ANNUAL"
          ? randomElement(["Family vacation", "Personal time off", "Travel plans", "Rest and recuperation", "Wedding ceremony"])
          : leaveType === "SICK"
            ? randomElement(["Malaria treatment", "Doctor's appointment", "Medical procedure", "Flu symptoms", "Back pain"])
            : randomElement(["Family bereavement", "Close relative's funeral", "Family emergency"]),
        status,
        approverId: status !== "PENDING" && status !== "CANCELLED" ? managerId : undefined,
        approverNote: status === "REJECTED" ? "Insufficient leave balance or scheduling conflict" : status === "HR_APPROVED" || status === "MANAGER_APPROVED" ? "Approved" : undefined,
        approvedAt: status === "HR_APPROVED" || status === "MANAGER_APPROVED" ? new Date() : undefined,
      },
    });
  }
  console.log("✅ 15 leave requests created\n");

  // ============================================
  // 13. CREATE PERFORMANCE REVIEWS AND GOALS
  // ============================================
  console.log("📊 Creating performance reviews and goals...");
  const reviewStatuses: ReviewStatus[] = ["DRAFT", "IN_PROGRESS", "SUBMITTED", "APPROVED"];

  for (let i = 0; i < 15; i++) {
    const emp = allEmployees[i];
    const managerId = departmentManagers[emp.departmentName];
    if (!managerId || managerId === emp.id) continue;

    await prisma.performanceReview.create({
      data: {
        employeeId: emp.id,
        reviewerId: managerId,
        cycle: "ANNUAL",
        period: `${currentYear - 1}`,
        status: randomElement(reviewStatuses),
        overallRating: parseFloat((Math.random() * 2 + 3).toFixed(1)),
        strengths: randomElement([
          "Excellent technical skills and problem-solving ability. Consistently delivers high-quality work ahead of deadlines.",
          "Strong leadership and communication skills. Effectively mentors junior team members.",
          "Great attention to detail and thoroughness. Reliable team member who takes ownership of tasks.",
          "Innovative thinker with a proactive approach. Always looking for ways to improve processes.",
        ]),
        improvements: randomElement([
          "Could improve on time management and prioritization of competing tasks.",
          "Should work on public speaking and presentation skills for stakeholder meetings.",
          "Would benefit from deeper cross-functional collaboration with other departments.",
          "Could be more proactive in seeking feedback and incorporating it into work.",
        ]),
        competencies: [
          { name: "Technical Skills", rating: randomInt(3, 5), weight: 30 },
          { name: "Communication", rating: randomInt(3, 5), weight: 20 },
          { name: "Teamwork", rating: randomInt(3, 5), weight: 20 },
          { name: "Problem Solving", rating: randomInt(3, 5), weight: 15 },
          { name: "Initiative", rating: randomInt(3, 5), weight: 15 },
        ],
        submittedAt: new Date(),
      },
    });
  }

  // Goals
  for (let i = 0; i < 20; i++) {
    const emp = randomElement(allEmployees);
    const goalTitles = [
      "Complete professional certification",
      "Improve customer satisfaction score by 15%",
      "Deliver Q1 project milestones on time",
      "Reduce operational costs by 10%",
      "Mentor 2 junior team members",
      "Lead cross-functional initiative",
      "Implement automated testing framework",
      "Increase sales pipeline by 25%",
      "Launch new marketing campaign",
      "Improve team velocity by 20%",
      "Complete leadership training programme",
      "Build and document API integrations",
    ];

    await prisma.goal.create({
      data: {
        employeeId: emp.id,
        title: randomElement(goalTitles),
        description: "Detailed plan and milestones to be discussed with manager during next 1-on-1.",
        targetDate: addMonths(now, randomInt(1, 6)),
        progress: randomInt(0, 100),
        status: randomElement(["in_progress", "completed", "not_started", "at_risk"]),
      },
    });
  }
  console.log("✅ Performance reviews and goals created\n");

  // ============================================
  // 14. CREATE TRAININGS AND ASSIGNMENTS
  // ============================================
  console.log("📚 Creating trainings...");
  const trainingsData = [
    { title: "Information Security Awareness", description: "Annual mandatory training covering data protection, phishing prevention, password hygiene, and secure handling of sensitive employee data.", provider: "HRFlow Academy", duration: 120, isRequired: true },
    { title: "Anti-Harassment and Workplace Ethics", description: "Training on maintaining a respectful workplace, recognizing and reporting harassment, and understanding company policies on workplace conduct.", provider: "HRFlow Academy", duration: 90, isRequired: true },
    { title: "Advanced Excel for HR Analytics", description: "Deep dive into pivot tables, VLOOKUP, Power Query, and dashboard creation for HR data analysis and reporting.", provider: "Coursera", duration: 480, isRequired: false },
    { title: "Project Management Fundamentals (PMP Prep)", description: "Introduction to project management methodologies including Agile, Scrum, and Waterfall. Covers planning, execution, and stakeholder management.", provider: "Udemy", duration: 600, isRequired: false },
    { title: "Nigerian Labour Law Essentials", description: "Overview of the Nigerian Labour Act, Employment Compensation Act, and Pension Reform Act. Essential for HR professionals and managers.", provider: "Law Firm Partners", duration: 240, isRequired: true },
    { title: "Leadership and People Management", description: "Developing leadership competencies including coaching, delegation, conflict resolution, and performance management skills.", provider: "LinkedIn Learning", duration: 360, isRequired: false },
  ];

  const createdTrainings: { id: string }[] = [];
  for (const t of trainingsData) {
    const training = await prisma.training.create({ data: t });
    createdTrainings.push({ id: training.id });
  }

  // Assign trainings
  const trainingStatuses: TrainingStatus[] = ["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "OVERDUE"];
  const assignedPairs = new Set<string>();

  for (let i = 0; i < 30; i++) {
    const training = randomElement(createdTrainings);
    const emp = randomElement(allEmployees);
    const key = `${training.id}-${emp.id}`;
    if (assignedPairs.has(key)) continue;
    assignedPairs.add(key);

    const status = randomElement(trainingStatuses);
    await prisma.trainingAssignment.create({
      data: {
        trainingId: training.id,
        employeeId: emp.id,
        status,
        dueDate: addMonths(now, randomInt(0, 3)),
        completedAt: status === "COMPLETED" ? subMonths(now, randomInt(0, 2)) : undefined,
        score: status === "COMPLETED" ? randomInt(70, 100) : undefined,
      },
    });
  }
  console.log(`✅ ${trainingsData.length} trainings with assignments created\n`);

  // ============================================
  // 15. CREATE ONBOARDING CHECKLISTS
  // ============================================
  console.log("📝 Creating onboarding checklists...");
  // Find recent hires (last 3 months)
  const recentHires = allEmployees.slice(-5);

  const onboardingItems = [
    { title: "Complete employee information form", category: "documentation", order: 1 },
    { title: "Submit bank account details", category: "documentation", order: 2 },
    { title: "Upload passport photograph", category: "documentation", order: 3 },
    { title: "Submit NIN and tax documents", category: "documentation", order: 4 },
    { title: "Sign employment contract", category: "documentation", order: 5 },
    { title: "Set up work email account", category: "it_setup", order: 6 },
    { title: "Install required software and tools", category: "it_setup", order: 7 },
    { title: "Complete security awareness training", category: "training", order: 8 },
    { title: "Meet with department manager", category: "orientation", order: 9 },
    { title: "Attend company orientation session", category: "orientation", order: 10 },
    { title: "Tour office facilities", category: "orientation", order: 11 },
    { title: "Set up pension account", category: "benefits", order: 12 },
    { title: "Enrol in health insurance (HMO)", category: "benefits", order: 13 },
    { title: "Complete first week check-in with HR", category: "check_in", order: 14 },
    { title: "Complete 30-day probation review", category: "check_in", order: 15 },
  ];

  for (const emp of recentHires) {
    for (const item of onboardingItems) {
      const isCompleted = item.order <= randomInt(5, 12);
      await prisma.onboardingChecklist.create({
        data: {
          employeeId: emp.id,
          title: item.title,
          category: item.category,
          status: isCompleted ? "COMPLETED" : item.order <= 8 ? "IN_PROGRESS" : "NOT_STARTED",
          dueDate: addDays(now, item.order * 2),
          completedAt: isCompleted ? subMonths(now, 1) : undefined,
          order: item.order,
        },
      });
    }
  }
  console.log(`✅ Onboarding checklists for ${recentHires.length} recent hires created\n`);

  // ============================================
  // 16. CREATE HOLIDAYS
  // ============================================
  console.log("🗓️ Creating Nigerian holidays...");
  for (const holiday of NIGERIAN_HOLIDAYS_2026) {
    await prisma.holiday.create({
      data: {
        name: holiday.name,
        date: holiday.date,
        isRecurring: ["New Year's Day", "Workers' Day", "Democracy Day", "Independence Day", "Christmas Day", "Boxing Day"].includes(holiday.name),
      },
    });
  }
  console.log(`✅ ${NIGERIAN_HOLIDAYS_2026.length} holidays created\n`);

  // ============================================
  // 17. CREATE NOTIFICATIONS
  // ============================================
  console.log("🔔 Creating notifications...");
  const notificationTemplates: { type: NotificationType; title: string; message: string }[] = [
    { type: "LEAVE_REQUEST", title: "New Leave Request", message: "A new leave request has been submitted and requires your approval." },
    { type: "LEAVE_APPROVED", title: "Leave Request Approved", message: "Your leave request has been approved by your manager." },
    { type: "PAYROLL_READY", title: "Payroll Processing Complete", message: "The monthly payroll has been processed. Review and approve for disbursement." },
    { type: "PAYSLIP_AVAILABLE", title: "Payslip Available", message: "Your payslip for the current month is now available for download." },
    { type: "PERFORMANCE_REVIEW", title: "Performance Review Due", message: "Your annual performance review is due. Please complete your self-assessment." },
    { type: "ONBOARDING_TASK", title: "Onboarding Task Reminder", message: "You have pending onboarding tasks. Please complete them before your due date." },
    { type: "JOB_APPLICATION", title: "New Job Application", message: "A new application has been received for the open position in your department." },
    { type: "INTERVIEW_SCHEDULED", title: "Interview Scheduled", message: "An interview has been scheduled. Please check your calendar for details." },
    { type: "GENERAL", title: "Company Announcement", message: "A new company policy update has been published. Please review the changes." },
    { type: "SYSTEM", title: "System Maintenance", message: "Scheduled system maintenance this weekend. The platform may be briefly unavailable." },
  ];

  // Notifications for admin
  for (const template of notificationTemplates.slice(0, 5)) {
    await prisma.notification.create({
      data: {
        userId: adminUser.id,
        type: template.type,
        title: template.title,
        message: template.message,
        link: "/dashboard",
        read: randomInt(0, 1) === 1,
        readAt: randomInt(0, 1) === 1 ? new Date() : undefined,
        createdAt: subMonths(now, randomInt(0, 1)),
      },
    });
  }

  // Notifications for random employees
  for (let i = 0; i < 20; i++) {
    const emp = randomElement(allEmployees);
    const template = randomElement(notificationTemplates);
    await prisma.notification.create({
      data: {
        userId: emp.userId,
        type: template.type,
        title: template.title,
        message: template.message,
        link: "/dashboard",
        read: randomInt(0, 1) === 1,
        createdAt: subMonths(now, randomInt(0, 2)),
      },
    });
  }
  console.log("✅ Notifications created\n");

  // ============================================
  // 18. CREATE AUDIT LOGS
  // ============================================
  console.log("📋 Creating audit logs...");
  const auditEntries: { action: AuditAction; entity: string; description: string }[] = [
    { action: "LOGIN", entity: "User", description: "User logged in" },
    { action: "CREATE", entity: "Employee", description: "New employee created" },
    { action: "UPDATE", entity: "Employee", description: "Employee profile updated" },
    { action: "CREATE", entity: "LeaveRequest", description: "Leave request submitted" },
    { action: "APPROVE", entity: "LeaveRequest", description: "Leave request approved" },
    { action: "REJECT", entity: "LeaveRequest", description: "Leave request rejected" },
    { action: "RUN_PAYROLL", entity: "PayrollRun", description: "Payroll processing initiated" },
    { action: "APPROVE", entity: "PayrollRun", description: "Payroll approved for disbursement" },
    { action: "GENERATE_PDF", entity: "Payslip", description: "Payslip PDF generated" },
    { action: "CREATE", entity: "Job", description: "Job posting created" },
    { action: "UPDATE", entity: "Job", description: "Job posting published" },
    { action: "EXPORT", entity: "Report", description: "Employee report exported" },
    { action: "CREATE", entity: "Application", description: "New job application received" },
    { action: "LOGIN", entity: "User", description: "Admin user logged in" },
    { action: "UPDATE", entity: "Company", description: "Company settings updated" },
  ];

  for (let i = 0; i < auditEntries.length; i++) {
    const entry = auditEntries[i];
    await prisma.auditLog.create({
      data: {
        userId: i < 10 ? adminUser.id : randomElement(allEmployees).userId,
        action: entry.action,
        entity: entry.entity,
        entityId: `seed-${i}`,
        ipAddress: `192.168.1.${randomInt(1, 254)}`,
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        createdAt: subMonths(now, randomInt(0, 3)),
      },
    });
  }
  console.log("✅ Audit logs created\n");

  // ============================================
  // SUMMARY
  // ============================================
  console.log("=".repeat(50));
  console.log("🎉 Seed completed successfully!");
  console.log("=".repeat(50));
  console.log(`
📊 Summary:
  - 1 Company: HRFlow Technologies
  - 1 Payroll Settings (Nigerian tax brackets)
  - 7 Leave Policies
  - 8 Departments with ${Object.values(departmentMap).reduce((sum, d) => sum + d.positions.length, 0)} Positions
  - 1 Super Admin (admin@hrflow.com / Admin@123)
  - 50 Employees across all departments
  - 10 Job Postings (Published, Draft, Closed)
  - 20 Candidates with Applications
  - 5 Payroll Runs (last 5 months)
  - Attendance records for current month
  - 15 Leave Requests
  - Performance Reviews and Goals
  - 6 Training programmes with assignments
  - Onboarding checklists for recent hires
  - 10 Nigerian Public Holidays (2026)
  - Notifications and Audit Logs

🔐 Login Credentials:
  - Admin: admin@hrflow.com / Admin@123
  - Employees: [firstname].[lastname]@hrflow.com / Employee@123
  - Candidates: [firstname].[lastname]@gmail.com / Candidate@123
`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("❌ Seed failed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
