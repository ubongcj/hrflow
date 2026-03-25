"use client";

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";

interface PayslipData {
  company: {
    name: string;
    address: string;
    email?: string;
    phone?: string;
    registrationNo?: string;
    taxId?: string;
    logo?: string;
  };
  employee: {
    name: string;
    employeeId: string;
    department: string;
    position: string;
    bankName?: string;
    bankAccountNo?: string;
  };
  period: string;
  payDate: string;
  earnings: {
    basicSalary: number;
    housingAllowance: number;
    transportAllowance: number;
    medicalAllowance: number;
    overtime: number;
    otherAllowances: number;
    totalGross: number;
  };
  deductions: {
    paye: number;
    pension: number;
    nhf: number;
    nhis: number;
    loanDeduction: number;
    otherDeductions: number;
    totalDeductions: number;
  };
  netPay: number;
}

const PRIMARY = "#1e40af";
const PRIMARY_LIGHT = "#dbeafe";
const DARK = "#1e293b";
const MUTED = "#64748b";
const BORDER = "#e2e8f0";
const SUCCESS = "#059669";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    padding: 40,
    color: DARK,
    backgroundColor: "#ffffff",
  },
  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 2,
    borderBottomColor: PRIMARY,
  },
  companyInfo: {
    flex: 1,
  },
  companyName: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: PRIMARY,
    marginBottom: 4,
  },
  companyDetail: {
    fontSize: 8,
    color: MUTED,
    marginBottom: 2,
  },
  payslipLabel: {
    fontSize: 22,
    fontFamily: "Helvetica-Bold",
    color: PRIMARY,
    textAlign: "right",
  },
  payslipSubLabel: {
    fontSize: 9,
    color: MUTED,
    textAlign: "right",
    marginTop: 4,
  },
  // Employee info
  employeeSection: {
    flexDirection: "row",
    marginBottom: 20,
    gap: 20,
  },
  infoBox: {
    flex: 1,
    backgroundColor: PRIMARY_LIGHT,
    borderRadius: 6,
    padding: 12,
  },
  infoBoxTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: PRIMARY,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  infoRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  infoLabel: {
    width: 80,
    fontSize: 8,
    color: MUTED,
  },
  infoValue: {
    flex: 1,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: DARK,
  },
  // Tables
  tableContainer: {
    marginBottom: 16,
  },
  tableTitle: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: DARK,
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: PRIMARY,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  tableHeaderText: {
    color: "#ffffff",
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  tableRowAlt: {
    backgroundColor: "#f8fafc",
  },
  tableCellLeft: {
    flex: 3,
    fontSize: 9,
  },
  tableCellRight: {
    flex: 2,
    fontSize: 9,
    textAlign: "right",
    fontFamily: "Helvetica",
  },
  tableTotalRow: {
    flexDirection: "row",
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: PRIMARY_LIGHT,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  tableTotalLabel: {
    flex: 3,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: PRIMARY,
  },
  tableTotalValue: {
    flex: 2,
    fontSize: 10,
    textAlign: "right",
    fontFamily: "Helvetica-Bold",
    color: PRIMARY,
  },
  // Net Pay
  netPayContainer: {
    marginTop: 8,
    marginBottom: 24,
    padding: 16,
    backgroundColor: SUCCESS,
    borderRadius: 8,
    alignItems: "center",
  },
  netPayLabel: {
    fontSize: 10,
    color: "#ffffff",
    opacity: 0.9,
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  netPayValue: {
    fontSize: 24,
    fontFamily: "Helvetica-Bold",
    color: "#ffffff",
  },
  netPayCurrency: {
    fontSize: 10,
    color: "#ffffff",
    opacity: 0.8,
    marginTop: 2,
  },
  // Summary row
  summaryRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 20,
  },
  summaryBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 6,
    padding: 10,
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: 7,
    color: MUTED,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: DARK,
  },
  // Footer
  footer: {
    position: "absolute",
    bottom: 30,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: {
    fontSize: 7,
    color: MUTED,
  },
  footerBold: {
    fontSize: 7,
    color: MUTED,
    fontFamily: "Helvetica-Bold",
  },
  confidential: {
    fontSize: 7,
    color: PRIMARY,
    fontFamily: "Helvetica-Bold",
    textAlign: "center",
    marginTop: 8,
  },
});

function formatNaira(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

interface EarningRow {
  label: string;
  amount: number;
}

interface DeductionRow {
  label: string;
  amount: number;
}

export function PayslipPDF({ data }: { data: PayslipData }) {
  const earningsRows: EarningRow[] = [
    { label: "Basic Salary", amount: data.earnings.basicSalary },
    { label: "Housing Allowance", amount: data.earnings.housingAllowance },
    { label: "Transport Allowance", amount: data.earnings.transportAllowance },
    { label: "Medical Allowance", amount: data.earnings.medicalAllowance },
    { label: "Overtime Pay", amount: data.earnings.overtime },
    { label: "Other Allowances", amount: data.earnings.otherAllowances },
  ].filter((row) => row.amount > 0);

  const deductionRows: DeductionRow[] = [
    { label: "PAYE (Income Tax)", amount: data.deductions.paye },
    { label: "Employee Pension (8%)", amount: data.deductions.pension },
    { label: "NHF (National Housing Fund)", amount: data.deductions.nhf },
    { label: "NHIS (Health Insurance)", amount: data.deductions.nhis },
    { label: "Loan Repayment", amount: data.deductions.loanDeduction },
    { label: "Other Deductions", amount: data.deductions.otherDeductions },
  ].filter((row) => row.amount > 0);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.companyInfo}>
            <Text style={styles.companyName}>{data.company.name}</Text>
            <Text style={styles.companyDetail}>{data.company.address}</Text>
            {data.company.email && (
              <Text style={styles.companyDetail}>{data.company.email}</Text>
            )}
            {data.company.phone && (
              <Text style={styles.companyDetail}>{data.company.phone}</Text>
            )}
          </View>
          <View>
            <Text style={styles.payslipLabel}>PAYSLIP</Text>
            <Text style={styles.payslipSubLabel}>{data.period}</Text>
          </View>
        </View>

        {/* Employee & Payment Info */}
        <View style={styles.employeeSection}>
          <View style={styles.infoBox}>
            <Text style={styles.infoBoxTitle}>Employee Details</Text>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Name:</Text>
              <Text style={styles.infoValue}>{data.employee.name}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Employee ID:</Text>
              <Text style={styles.infoValue}>{data.employee.employeeId}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Department:</Text>
              <Text style={styles.infoValue}>{data.employee.department}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Position:</Text>
              <Text style={styles.infoValue}>{data.employee.position}</Text>
            </View>
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.infoBoxTitle}>Payment Details</Text>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Pay Period:</Text>
              <Text style={styles.infoValue}>{data.period}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Pay Date:</Text>
              <Text style={styles.infoValue}>{data.payDate}</Text>
            </View>
            {data.employee.bankName && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Bank:</Text>
                <Text style={styles.infoValue}>{data.employee.bankName}</Text>
              </View>
            )}
            {data.employee.bankAccountNo && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Account No:</Text>
                <Text style={styles.infoValue}>
                  ****{data.employee.bankAccountNo.slice(-4)}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Summary Row */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Gross Earnings</Text>
            <Text style={styles.summaryValue}>
              {formatNaira(data.earnings.totalGross)}
            </Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Total Deductions</Text>
            <Text style={{ ...styles.summaryValue, color: "#dc2626" }}>
              {formatNaira(data.deductions.totalDeductions)}
            </Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Net Pay</Text>
            <Text style={{ ...styles.summaryValue, color: SUCCESS }}>
              {formatNaira(data.netPay)}
            </Text>
          </View>
        </View>

        {/* Earnings & Deductions side by side */}
        <View style={{ flexDirection: "row", gap: 16 }}>
          {/* Earnings Table */}
          <View style={{ ...styles.tableContainer, flex: 1 }}>
            <View style={styles.tableHeader}>
              <Text style={{ ...styles.tableHeaderText, flex: 3 }}>
                Earnings
              </Text>
              <Text
                style={{
                  ...styles.tableHeaderText,
                  flex: 2,
                  textAlign: "right",
                }}
              >
                Amount (NGN)
              </Text>
            </View>
            {earningsRows.map((row, i) => (
              <View
                key={row.label}
                style={[styles.tableRow, i % 2 === 1 ? styles.tableRowAlt : {}]}
              >
                <Text style={styles.tableCellLeft}>{row.label}</Text>
                <Text style={styles.tableCellRight}>
                  {formatNaira(row.amount)}
                </Text>
              </View>
            ))}
            <View style={styles.tableTotalRow}>
              <Text style={styles.tableTotalLabel}>Total Earnings</Text>
              <Text style={styles.tableTotalValue}>
                {formatNaira(data.earnings.totalGross)}
              </Text>
            </View>
          </View>

          {/* Deductions Table */}
          <View style={{ ...styles.tableContainer, flex: 1 }}>
            <View style={styles.tableHeader}>
              <Text style={{ ...styles.tableHeaderText, flex: 3 }}>
                Deductions
              </Text>
              <Text
                style={{
                  ...styles.tableHeaderText,
                  flex: 2,
                  textAlign: "right",
                }}
              >
                Amount (NGN)
              </Text>
            </View>
            {deductionRows.map((row, i) => (
              <View
                key={row.label}
                style={[styles.tableRow, i % 2 === 1 ? styles.tableRowAlt : {}]}
              >
                <Text style={styles.tableCellLeft}>{row.label}</Text>
                <Text style={styles.tableCellRight}>
                  {formatNaira(row.amount)}
                </Text>
              </View>
            ))}
            <View style={styles.tableTotalRow}>
              <Text style={styles.tableTotalLabel}>Total Deductions</Text>
              <Text style={{ ...styles.tableTotalValue, color: "#dc2626" }}>
                {formatNaira(data.deductions.totalDeductions)}
              </Text>
            </View>
          </View>
        </View>

        {/* Net Pay Highlight */}
        <View style={styles.netPayContainer}>
          <Text style={styles.netPayLabel}>Net Pay</Text>
          <Text style={styles.netPayValue}>
            NGN {formatNaira(data.netPay)}
          </Text>
          <Text style={styles.netPayCurrency}>Nigerian Naira</Text>
        </View>

        {/* Confidential Notice */}
        <Text style={styles.confidential}>
          This is a computer-generated document and does not require a
          signature. Confidential - For the named recipient only.
        </Text>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <View>
            <Text style={styles.footerBold}>{data.company.name}</Text>
            {data.company.registrationNo && (
              <Text style={styles.footerText}>
                RC: {data.company.registrationNo}
              </Text>
            )}
            {data.company.taxId && (
              <Text style={styles.footerText}>
                TIN: {data.company.taxId}
              </Text>
            )}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.footerText}>
              Generated by HRFlow Payroll System
            </Text>
            <Text style={styles.footerText}>
              {new Date().toLocaleDateString("en-NG", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export type { PayslipData };
