import { formatMoney, type PromptPaySettings, type RentalInvoice } from "./types";

const WIDTH = 1080;
const HEIGHT = 1560;

export function canShareInvoiceFile(file: File) {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
  try {
    return typeof navigator.canShare !== "function" || navigator.canShare({ files: [file] });
  } catch {
    // Some Android WebViews expose canShare but throw for image files.
    return false;
  }
}

export function getLineShareUrl(text: string) {
  return `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
}

export function downloadInvoiceImage(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  link.click();
  // Keep the object URL alive briefly so Android's download manager can read it.
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function drawText(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, weight = 400) {
  context.font = `${weight} ${size}px Arial, "Noto Sans Thai", sans-serif`;
  context.fillText(text, x, y);
}

function wrapText(context: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = Array.from(text);
  let line = "";
  let currentY = y;
  for (const word of words) {
    const candidate = line + word;
    if (context.measureText(candidate).width > maxWidth && line) {
      context.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
    } else {
      line = candidate;
    }
  }
  if (line) context.fillText(line, x, currentY);
  return currentY;
}

async function loadImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("โหลดรูป QR สำหรับภาพแชร์ไม่สำเร็จ"));
    image.src = dataUrl;
  });
}

export async function createInvoiceShareImage(invoice: RentalInvoice, settings: PromptPaySettings, amount: number) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("อุปกรณ์ไม่รองรับการสร้างภาพสำหรับแชร์");
  const qr = settings.paymentQrImage ? await loadImage(settings.paymentQrImage) : null;
  const paidAmount = Number(invoice.paidAmount ?? (invoice.status === "paid" ? invoice.totalAmount : 0));
  const balanceAmount = Math.max(0, Number(invoice.balanceAmount ?? invoice.totalAmount - paidAmount));
  const extras = (invoice.extras || []).reduce((sum, item) => sum + Number(item.amount), 0);

  context.fillStyle = "#f7faf8";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = "#111816";
  drawText(context, "ROOMRENT", 64, 84, 39, 700);
  context.fillStyle = "#52645a";
  drawText(context, "ใบแจ้งค่าเช่าห้องพักรายเดือน", 64, 122, 23);
  context.fillStyle = "#111816";
  drawText(context, `ห้อง ${invoice.roomNumber}`, 64, 191, 31, 700);
  context.fillStyle = "#52645a";
  wrapText(context, invoice.tenantName, 64, 229, 560, 32);
  drawText(context, `รอบบิล ${invoice.period} · ครบกำหนด ${invoice.dueDate}`, 64, 277, 21);

  context.fillStyle = "#ffffff";
  roundRect(context, 48, 315, 984, 530, 26);
  context.fillStyle = "#111816";
  drawText(context, "รายละเอียดค่าใช้จ่าย", 82, 369, 27, 700);
  context.fillStyle = "#839087";
  drawText(context, "รายการ", 82, 414, 19, 600);
  drawText(context, "รายละเอียด", 395, 414, 19, 600);
  drawText(context, "จำนวนเงิน", 890, 414, 19, 600);
  context.strokeStyle = "#e5ece7";
  context.beginPath(); context.moveTo(82, 430); context.lineTo(998, 430); context.stroke();
  const rows: Array<[string, string, number]> = [
    ["ค่าเช่าห้อง", "ค่าเช่ารายเดือน", Number(invoice.rentAmount)],
    ["ค่าน้ำ", `${Number(invoice.waterUnits).toLocaleString("th-TH")} หน่วย × ${formatMoney(invoice.waterRate)}`, Number(invoice.waterAmount)],
    ["ค่าไฟ", `${Number(invoice.electricUnits).toLocaleString("th-TH")} หน่วย × ${formatMoney(invoice.electricRate)}`, Number(invoice.electricAmount)],
    ...(invoice.extras || []).map(item => [item.label, "ค่าใช้จ่ายเพิ่มเติม", Number(item.amount)] as [string, string, number]),
  ];
  if (extras === 0) rows.push(["ค่าใช้จ่ายเพิ่มเติม", "ไม่มี", 0]);
  let rowY = 474;
  for (const [label, detail, value] of rows) {
    context.fillStyle = "#435249"; drawText(context, label, 82, rowY, 20, 600);
    context.fillStyle = "#7d8980"; drawText(context, detail, 395, rowY, 18);
    context.fillStyle = "#263a31"; context.textAlign = "right"; drawText(context, formatMoney(value), 998, rowY, 20, 700); context.textAlign = "left";
    context.strokeStyle = "#eef2ef"; context.beginPath(); context.moveTo(82, rowY + 18); context.lineTo(998, rowY + 18); context.stroke();
    rowY += 57;
  }
  context.fillStyle = "#eef7f2"; roundRect(context, 72, 694, 936, 113, 16);
  context.fillStyle = "#315044"; drawText(context, "ยอดรวมทั้งสิ้น", 96, 741, 22, 600);
  context.fillStyle = "#0f513e"; context.textAlign = "right"; drawText(context, formatMoney(invoice.totalAmount), 984, 750, 34, 700); context.textAlign = "left";
  context.fillStyle = "#69776e"; drawText(context, `ชำระแล้ว ${formatMoney(paidAmount)}   ·   ยอดค้างชำระ ${formatMoney(balanceAmount)}`, 96, 782, 19);

  context.fillStyle = "#ffffff";
  roundRect(context, 48, 875, 984, 510, 26);
  context.fillStyle = "#111816"; drawText(context, qr ? "สแกน QR เพื่อชำระเงิน" : "ข้อมูลการโอนเงิน", 82, 928, 28, 700);
  if (qr) {
    context.fillStyle = "#f1f7f3"; roundRect(context, 82, 956, 335, 335, 18);
    const scale = Math.min(295 / qr.naturalWidth, 295 / qr.naturalHeight);
    const qrWidth = qr.naturalWidth * scale;
    const qrHeight = qr.naturalHeight * scale;
    context.drawImage(qr, 102 + (295 - qrWidth) / 2, 976 + (295 - qrHeight) / 2, qrWidth, qrHeight);
  }
  const infoX = qr ? 480 : 82;
  context.fillStyle = "#263a31"; drawText(context, "ผู้รับเงิน", infoX, 1015, 19, 600);
  drawText(context, settings.recipientName, infoX, 1055, 25, 700);
  context.fillStyle = "#52645a"; drawText(context, "เลขที่บัญชีธนาคาร", infoX, 1120, 19, 600);
  context.fillStyle = "#111816"; drawText(context, settings.bankAccount ?? "ไม่ระบุ", infoX, 1160, 25, 700);
  context.fillStyle = "#0f513e"; drawText(context, `ยอดที่ต้องชำระ ${formatMoney(amount)}`, infoX, 1230, 27, 700);
  context.fillStyle = "#68766e"; wrapText(context, qr ? "สแกนแล้วตรวจสอบชื่อผู้รับและยอดเงินก่อนยืนยัน" : "กรุณาตรวจสอบชื่อผู้รับและยอดเงินก่อนยืนยัน", infoX, 1272, qr ? 470 : 850, 28);

  context.fillStyle = "#68766e";
  drawText(context, "สร้างจาก RoomRent · กรุณาเก็บหลักฐานการโอนเงิน", 64, 1495, 18);
  return canvasToBlob(canvas);
}

function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("บันทึกภาพสำหรับแชร์ไม่สำเร็จ")), "image/png");
  });
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}
