import QRCode from "qrcode";
import { createPromptPayPayload, isValidPromptPayId } from "./promptpay";
import { formatMoney, type PromptPaySettings, type RentalInvoice } from "./types";

function drawText(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, weight = 400) {
  context.font = `${weight} ${size}px Arial, "Noto Sans Thai", sans-serif`;
  context.fillText(text, x, y);
}

export async function createInvoiceShareImage(invoice: RentalInvoice, settings: PromptPaySettings, amount: number) {
  const hasQr = isValidPromptPayId(settings.id);
  const qrImage = hasQr
    ? await loadImage(await QRCode.toDataURL(createPromptPayPayload(settings.id), {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 640,
        color: { dark: "#111816", light: "#ffffff" },
      }))
    : null;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("อุปกรณ์ไม่รองรับการสร้างภาพสำหรับแชร์");

  context.fillStyle = "#f7faf8";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#111816";
  drawText(context, "ROOMRENT", 72, 105, 42, 700);
  context.fillStyle = "#52645a";
  drawText(context, "ใบแจ้งค่าเช่าห้องพักรายเดือน", 72, 150, 24);
  context.fillStyle = "#111816";
  drawText(context, `ห้อง ${invoice.roomNumber} · ${invoice.tenantName}`, 72, 235, 32, 700);
  context.fillStyle = "#52645a";
  drawText(context, `รอบบิล ${invoice.period} · ครบกำหนด ${invoice.dueDate}`, 72, 280, 23);

  context.fillStyle = "#ffffff";
  roundRect(context, 54, 330, 972, 850, 28);
  context.fillStyle = "#111816";
  drawText(context, hasQr ? "สแกน QR เพื่อชำระเงิน" : "โอนเงินเข้าบัญชีธนาคาร", 90, 405, 30, 700);
  context.fillStyle = "#0f513e";
  drawText(context, formatMoney(amount), 90, 475, 52, 700);
  context.fillStyle = "#52645a";
  drawText(context, hasQr ? "QR นี้ไม่ล็อกยอดเงิน ผู้โอนสามารถแก้ไขยอดในแอปธนาคารได้" : "กรุณาตรวจสอบเลขบัญชีและกรอกยอดโอนให้ถูกต้อง", 90, 525, 21);
  if (qrImage) {
    context.drawImage(qrImage, 90, 590, 430, 430);
  } else {
    context.fillStyle = "#eaf3ee";
    roundRect(context, 90, 590, 430, 430, 24);
    context.fillStyle = "#0f513e";
    drawText(context, "เลขที่บัญชี", 135, 760, 28, 700);
    drawText(context, settings.bankAccount ?? "ไม่ระบุ", 135, 830, 34, 700);
    context.fillStyle = "#52645a";
    drawText(context, "โอนผ่าน Mobile Banking", 135, 900, 22);
  }
  context.fillStyle = "#263a31";
  drawText(context, `ผู้รับเงิน: ${settings.recipientName}`, 580, 650, 27, 700);
  if (hasQr) drawText(context, `PromptPay ····${settings.id.slice(-4)}`, 580, 710, 23);
  if (settings.bankAccount) drawText(context, `บัญชีธนาคาร ····${settings.bankAccount.slice(-4)}`, 580, 760, 23);
  context.fillStyle = "#68766e";
  drawText(context, "กรุณาตรวจสอบชื่อผู้รับและยอดเงินก่อนยืนยัน", 580, 835, 20);
  drawText(context, "ยอดตามใบแจ้งหนี้อาจเปลี่ยนแปลงได้ตามยอดค้างชำระ", 580, 875, 20);
  context.fillStyle = "#111816";
  drawText(context, "รายละเอียดบิล", 90, 1090, 23, 700);
  drawText(context, `ยอดรวมสุทธิ ${formatMoney(invoice.totalAmount)}`, 90, 1135, 23);
  context.fillStyle = "#68766e";
  drawText(context, "สร้างจาก RoomRent · กรุณาเก็บหลักฐานการโอนเงิน", 72, 1265, 19);
  return canvasToBlob(canvas);
}

function loadImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("โหลด QR สำหรับสร้างภาพไม่สำเร็จ"));
    image.src = dataUrl;
  });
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
