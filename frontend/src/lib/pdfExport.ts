import { jsPDF } from "jspdf";
import { formatZAR, memberRefCode } from "./whatsapp";

export async function generateGN404Certificate(ledger: any): Promise<Blob> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const { group, cash_tie, members } = ledger;
  const cleanName = (group.name || "Stokvel Group").trim();
  const codeDisplay = group.short_code || group.slug;

  const payloadStr = JSON.stringify({ id: group.id, year: group.cycle_year, bal: cash_tie.expected_balance_cents });
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payloadStr));
  const checksum = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 14).toUpperCase();
  const today = new Date().toISOString().slice(0, 10);

  // Top Emerald Header Banner
  doc.setFillColor(15, 107, 58);
  doc.rect(0, 0, 210, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(cleanName.toUpperCase(), 14, 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(`Annual Financial Summary & Member Certificate (${group.cycle_year})`, 14, 23);
  doc.setFontSize(9);
  doc.text(`Group Code: ${codeDisplay}   |   Printed: ${today}   |   Verify ID: ${checksum}`, 14, 29);

  // Cream Money Summary Box
  doc.setFillColor(250, 247, 240);
  doc.setDrawColor(214, 207, 194);
  doc.roundedRect(14, 42, 182, 42, 2, 2, "FD");

  doc.setTextColor(20, 24, 31);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("GROUP MONEY SUMMARY", 20, 51);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(`Total Money Paid In:`, 20, 60);
  doc.text(formatZAR(cash_tie.member_credits_cents), 100, 60);
  doc.text(`Bank Interest Earned:`, 20, 67);
  doc.text(formatZAR(cash_tie.bank_interest_cents), 100, 67);
  doc.text(`Less Bank Fees / Payouts:`, 20, 74);
  doc.text(`-${formatZAR(cash_tie.bank_fees_cents + cash_tie.verified_payouts_cents)}`, 100, 74);

  doc.setFillColor(230, 244, 236);
  doc.roundedRect(132, 48, 58, 29, 2, 2, "F");
  doc.setTextColor(15, 107, 58);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("NET BOOK BALANCE", 136, 56);
  doc.setFontSize(15);
  doc.text(formatZAR(cash_tie.expected_balance_cents), 136, 68);

  // Ruled Exercise-Book Member Table Header
  let y = 96;
  doc.setFillColor(241, 236, 225);
  doc.rect(14, y, 182, 9, "F");
  doc.setTextColor(20, 24, 31);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Member Name", 17, y + 6);
  doc.text("Ref", 68, y + 6);
  doc.text("Helper / Beneficiary", 88, y + 6);
  doc.text("Total Paid", 142, y + 6);
  doc.text("Status", 172, y + 6);
  y += 12;

  const list = members || [];
  list.forEach((m: any, idx: number) => {
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    if (idx % 2 === 1) {
      doc.setFillColor(250, 247, 240);
      doc.rect(14, y - 5, 182, 9, "F");
    }
    const ref = memberRefCode(group.short_code, group.slug, m.rotation_slot || idx + 1);
    const helper = m.successor_name || (m.proxy_aliases && m.proxy_aliases[0]) || "Self";
    const paidUp = m.settled_cents >= group.contribution_cents;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(20, 24, 31);
    doc.text(String(m.display_name || "").slice(0, 24), 17, y);

    doc.setFont("helvetica", "normal");
    doc.text(ref, 68, y);
    doc.text(String(helper).slice(0, 24), 88, y);
    doc.text(formatZAR(m.settled_cents), 142, y);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(paidUp ? 15 : 154, paidUp ? 107 : 77, paidUp ? 58 : 0);
    doc.text(paidUp ? "PAID UP" : "PENDING", 172, y);

    doc.setDrawColor(230, 224, 214);
    doc.line(14, y + 3, 196, y + 3);
    y += 10;
  });

  // Committee Sign-Off Block (GN 404 Governance)
  const sigY = Math.max(y + 16, 252);
  doc.setTextColor(55, 65, 81);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("COMMITTEE SIGN-OFF (AGM / YEAR-END VERIFICATION)", 14, sigY);
  doc.setFont("helvetica", "normal");
  doc.text("Chairperson: ________________________", 14, sigY + 12);
  doc.text("Treasurer: __________________________", 108, sigY + 12);
  doc.text("Date: ___________________", 14, sigY + 22);
  doc.setFontSize(8);
  doc.text("Non-custodial record book generated on device from verified bank statements (Banks Act GN 404 format).", 14, sigY + 30);

  return doc.output("blob");
}