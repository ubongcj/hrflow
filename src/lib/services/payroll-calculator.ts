/**
 * Full payroll calculation engine for Nigerian payroll.
 *
 * Implements:
 * - PAYE (Pay-As-You-Earn) tax using Nigerian tax brackets
 * - Employee pension contribution (PenCom)
 * - NHF (National Housing Fund)
 * - NHIS (National Health Insurance Scheme)
 * - Net pay computation
 */

export interface PayrollEmployeeInput {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  basicSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  medicalAllowance: number;
  otherAllowances: number;
  bankName?: string | null;
  bankAccountNo?: string | null;
  bankSortCode?: string | null;
}

export interface PayrollSettings {
  pensionRate: number;        // e.g. 8.0 (percent)
  employerPensionRate: number; // e.g. 10.0 (percent)
  nhfRate: number;            // e.g. 2.5 (percent)
  nhisRate: number;           // e.g. 5.0 (percent)
  overtimeMultiplier: number; // e.g. 1.5
}

export interface TaxBracket {
  min: number;
  max: number | null;
  rate: number; // percentage
}

export interface PayrollItemResult {
  employeeId: string;
  basicSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  medicalAllowance: number;
  otherAllowances: number;
  overtime: number;
  grossPay: number;
  taxableIncome: number;
  paye: number;
  pension: number;
  employerPension: number;
  nhf: number;
  nhis: number;
  otherDeductions: number;
  loanDeduction: number;
  totalDeductions: number;
  netPay: number;
  bankName: string | null;
  bankAccountNo: string | null;
  bankSortCode: string | null;
}

/**
 * Calculate gross pay from all earnings components.
 */
export function calculateGrossPay(
  basicSalary: number,
  housingAllowance: number = 0,
  transportAllowance: number = 0,
  medicalAllowance: number = 0,
  otherAllowances: number = 0,
  overtime: number = 0
): number {
  return (
    basicSalary +
    housingAllowance +
    transportAllowance +
    medicalAllowance +
    otherAllowances +
    overtime
  );
}

/**
 * Calculate Nigerian PAYE tax.
 *
 * Step 1: Compute Consolidated Relief Allowance (CRA)
 *   CRA = 20% of gross income + max(NGN 200,000, 1% of gross income)
 *
 * Step 2: Compute taxable income
 *   Taxable = Annual Gross - CRA - Pension (employee contribution)
 *
 * Step 3: Apply progressive tax brackets:
 *   First  NGN 300,000 => 7%
 *   Next   NGN 300,000 => 11%
 *   Next   NGN 500,000 => 15%
 *   Next   NGN 500,000 => 19%
 *   Next   NGN 1,600,000 => 21%
 *   Above  NGN 3,200,000 => 24%
 *
 * @param annualGross    - Total annual gross pay.
 * @param annualPension  - Annual employee pension contribution (deducted before tax).
 * @returns Annual PAYE tax amount.
 */
export function calculatePAYE(
  annualGross: number,
  annualPension: number = 0
): number {
  if (annualGross <= 0) return 0;

  // Consolidated Relief Allowance
  const onePercentGross = annualGross * 0.01;
  const cra = annualGross * 0.2 + Math.max(200000, onePercentGross);

  // Taxable income after CRA and pension
  const taxableIncome = Math.max(0, annualGross - cra - annualPension);

  if (taxableIncome <= 0) return 0;

  const brackets: { limit: number; rate: number }[] = [
    { limit: 300000, rate: 0.07 },
    { limit: 300000, rate: 0.11 },
    { limit: 500000, rate: 0.15 },
    { limit: 500000, rate: 0.19 },
    { limit: 1600000, rate: 0.21 },
    { limit: Infinity, rate: 0.24 },
  ];

  let remaining = taxableIncome;
  let totalTax = 0;

  for (const bracket of brackets) {
    if (remaining <= 0) break;
    const taxableAmount = Math.min(remaining, bracket.limit);
    totalTax += taxableAmount * bracket.rate;
    remaining -= taxableAmount;
  }

  // Minimum tax rule: 1% of gross income
  const minimumTax = annualGross * 0.01;

  return Math.round(Math.max(totalTax, minimumTax) * 100) / 100;
}

/**
 * Calculate monthly PAYE from monthly gross.
 */
export function calculateMonthlyPAYE(
  monthlyGross: number,
  monthlyPension: number = 0
): number {
  const annualGross = monthlyGross * 12;
  const annualPension = monthlyPension * 12;
  const annualPAYE = calculatePAYE(annualGross, annualPension);
  return Math.round((annualPAYE / 12) * 100) / 100;
}

/**
 * Calculate employee pension contribution.
 * Pensionable earnings = basic salary + housing allowance + transport allowance.
 *
 * @param basicSalary        - Monthly basic salary.
 * @param housingAllowance   - Monthly housing allowance.
 * @param transportAllowance - Monthly transport allowance.
 * @param rate               - Contribution rate as a percentage (default 8%).
 * @returns Monthly pension contribution.
 */
export function calculatePension(
  basicSalary: number,
  housingAllowance: number = 0,
  transportAllowance: number = 0,
  rate: number = 8
): number {
  const pensionable = basicSalary + housingAllowance + transportAllowance;
  return Math.round(pensionable * (rate / 100) * 100) / 100;
}

/**
 * Calculate employer pension contribution.
 */
export function calculateEmployerPension(
  basicSalary: number,
  housingAllowance: number = 0,
  transportAllowance: number = 0,
  rate: number = 10
): number {
  const pensionable = basicSalary + housingAllowance + transportAllowance;
  return Math.round(pensionable * (rate / 100) * 100) / 100;
}

/**
 * Calculate National Housing Fund (NHF) contribution.
 * NHF = 2.5% of basic salary.
 *
 * @param basicSalary - Monthly basic salary.
 * @param rate        - NHF rate as a percentage (default 2.5%).
 * @returns Monthly NHF contribution.
 */
export function calculateNHF(
  basicSalary: number,
  rate: number = 2.5
): number {
  return Math.round(basicSalary * (rate / 100) * 100) / 100;
}

/**
 * Calculate National Health Insurance Scheme (NHIS) contribution.
 * NHIS = 5% of basic salary (employee portion).
 *
 * @param basicSalary - Monthly basic salary.
 * @param rate        - NHIS rate as a percentage (default 5%).
 * @returns Monthly NHIS contribution.
 */
export function calculateNHIS(
  basicSalary: number,
  rate: number = 5
): number {
  return Math.round(basicSalary * (rate / 100) * 100) / 100;
}

/**
 * Calculate net pay after all deductions.
 *
 * @param grossPay        - Total gross pay.
 * @param paye            - PAYE tax deduction.
 * @param pension         - Employee pension deduction.
 * @param nhf             - NHF deduction.
 * @param nhis            - NHIS deduction.
 * @param otherDeductions - Any other deductions.
 * @param loanDeduction   - Loan repayment deduction.
 * @returns Net pay amount.
 */
export function calculateNetPay(
  grossPay: number,
  paye: number,
  pension: number,
  nhf: number,
  nhis: number,
  otherDeductions: number = 0,
  loanDeduction: number = 0
): number {
  const totalDeductions =
    paye + pension + nhf + nhis + otherDeductions + loanDeduction;
  return Math.round((grossPay - totalDeductions) * 100) / 100;
}

/**
 * Process full payroll calculation for a single employee.
 *
 * Takes an employee's salary information and payroll settings,
 * and returns a complete PayrollItem breakdown.
 *
 * @param employee - Employee salary and identity data.
 * @param settings - Company payroll settings (rates, multipliers).
 * @param options  - Optional overrides (overtime hours, extra deductions, loans).
 * @returns Complete payroll item result.
 */
export function processPayrollForEmployee(
  employee: PayrollEmployeeInput,
  settings: PayrollSettings,
  options?: {
    overtimeHours?: number;
    otherDeductions?: number;
    loanDeduction?: number;
  }
): PayrollItemResult {
  const {
    basicSalary,
    housingAllowance,
    transportAllowance,
    medicalAllowance,
    otherAllowances,
  } = employee;

  // Calculate overtime pay
  const overtimeHours = options?.overtimeHours ?? 0;
  const hourlyRate = basicSalary / (22 * 8); // 22 working days, 8 hours/day
  const overtime =
    Math.round(overtimeHours * hourlyRate * settings.overtimeMultiplier * 100) / 100;

  // Gross pay
  const grossPay = calculateGrossPay(
    basicSalary,
    housingAllowance,
    transportAllowance,
    medicalAllowance,
    otherAllowances,
    overtime
  );

  // Employee pension
  const pension = calculatePension(
    basicSalary,
    housingAllowance,
    transportAllowance,
    settings.pensionRate
  );

  // Employer pension (for records, not deducted from employee)
  const employerPension = calculateEmployerPension(
    basicSalary,
    housingAllowance,
    transportAllowance,
    settings.employerPensionRate
  );

  // NHF
  const nhf = calculateNHF(basicSalary, settings.nhfRate);

  // NHIS
  const nhis = calculateNHIS(basicSalary, settings.nhisRate);

  // PAYE (monthly) -- pension is tax-deductible
  const paye = calculateMonthlyPAYE(grossPay, pension);

  // Taxable income (for records)
  const annualGross = grossPay * 12;
  const annualPension = pension * 12;
  const onePercentGross = annualGross * 0.01;
  const cra = annualGross * 0.2 + Math.max(200000, onePercentGross);
  const annualTaxable = Math.max(0, annualGross - cra - annualPension);
  const taxableIncome = Math.round((annualTaxable / 12) * 100) / 100;

  // Other deductions & loans
  const otherDeductions = options?.otherDeductions ?? 0;
  const loanDeduction = options?.loanDeduction ?? 0;

  // Net pay
  const netPay = calculateNetPay(
    grossPay,
    paye,
    pension,
    nhf,
    nhis,
    otherDeductions,
    loanDeduction
  );

  const totalDeductions =
    paye + pension + nhf + nhis + otherDeductions + loanDeduction;

  return {
    employeeId: employee.id,
    basicSalary,
    housingAllowance,
    transportAllowance,
    medicalAllowance,
    otherAllowances,
    overtime,
    grossPay,
    taxableIncome,
    paye,
    pension,
    employerPension,
    nhf,
    nhis,
    otherDeductions,
    loanDeduction,
    totalDeductions: Math.round(totalDeductions * 100) / 100,
    netPay,
    bankName: employee.bankName ?? null,
    bankAccountNo: employee.bankAccountNo ?? null,
    bankSortCode: employee.bankSortCode ?? null,
  };
}
