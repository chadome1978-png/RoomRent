import { describe, expect, it } from "vitest";
import { getLineShareUrl } from "./invoiceShare";

const syntheticInvoiceText = [
  "บิลค่าเช่าห้อง ห้อง TEST-01 · รอบ 2569-12",
  "ค่าเช่าห้อง: ฿3,000.00",
  "ค่าน้ำ: 10 หน่วย × ฿25.00 = ฿250.00",
  "ค่าไฟ: 20 หน่วย × ฿7.00 = ฿140.00",
  "ยอดรวมทั้งสิ้น: ฿3,390.00",
  "ชำระแล้ว: ฿0.00",
  "ยอดค้างชำระ: ฿3,390.00",
].join("\n");

describe("Invoice LINE sharing fallback", () => {
  it("builds a LINE text URL without losing Thai invoice details", () => {
    const url = getLineShareUrl(syntheticInvoiceText);
    expect(url.startsWith("https://line.me/R/msg/text/?")).toBe(true);
    expect(decodeURIComponent(url.split("?")[1])).toContain("ห้อง TEST-01");
    expect(decodeURIComponent(url.split("?")[1])).toContain("ยอดค้างชำระ: ฿3,390.00");
  });

  it("keeps the fallback text-only by design so the user attaches the generated PNG manually", () => {
    const url = getLineShareUrl(syntheticInvoiceText);
    expect(url).not.toContain("data:image");
    expect(url).not.toContain("bank-account");
  });
});
