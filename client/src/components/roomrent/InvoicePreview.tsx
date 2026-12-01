import { Check, Copy, Download, ExternalLink, FileText, Pencil, Printer, QrCode, Settings2, Share2, Trash2, X } from "lucide-react";
import { useState } from "react";
import { PromptPayQr } from "./PromptPayQr";
import { hasPaymentRecipient } from "./promptpay";
import { canShareInvoiceFile, createInvoiceShareImage, downloadInvoiceImage, getLineShareUrl } from "./invoiceShare";
import { formatMoney, formatPeriod, formatThaiDate, type PromptPaySettings, type RentalInvoice } from "./types";

type Props = {
  invoice: RentalInvoice;
  onClose: () => void;
  onSetPaid: (invoice: RentalInvoice, paidAmount: number) => void;
  onDelete: (invoice: RentalInvoice) => void;
  onEdit: (invoice: RentalInvoice) => void;
  onConfigurePromptPay: () => void;
  promptPaySettings?: PromptPaySettings;
  busy?: boolean;
};

function invoiceMessage(invoice: RentalInvoice, settings?: PromptPaySettings) {
  const extras = (invoice.extras || []).map(item => `• ${item.label}: ${formatMoney(item.amount)}`).join("\n");
  const paidAmount = Number(invoice.paidAmount ?? (invoice.status === "paid" ? invoice.totalAmount : 0));
  const balanceAmount = Math.max(0, Number(invoice.balanceAmount ?? invoice.totalAmount - paidAmount));
  return [
    `บิลค่าเช่าห้อง ห้อง ${invoice.roomNumber} · รอบ ${formatPeriod(invoice.period)}`,
    `ผู้เช่า: ${invoice.tenantName}`,
    "",
    "รายละเอียดค่าใช้จ่าย",
    `ค่าเช่าห้อง: ${formatMoney(invoice.rentAmount)}`,
    `ค่าน้ำ: ${Number(invoice.waterUnits).toLocaleString("th-TH")} หน่วย × ${formatMoney(invoice.waterRate)} = ${formatMoney(invoice.waterAmount)}`,
    `ค่าไฟ: ${Number(invoice.electricUnits).toLocaleString("th-TH")} หน่วย × ${formatMoney(invoice.electricRate)} = ${formatMoney(invoice.electricAmount)}`,
    extras,
    "",
    `ยอดรวมทั้งสิ้น: ${formatMoney(invoice.totalAmount)}`,
    `ชำระแล้ว: ${formatMoney(paidAmount)}`,
    `ยอดค้างชำระ: ${formatMoney(balanceAmount)}`,
    `ครบกำหนด ${formatThaiDate(invoice.dueDate)}`,
    invoice.note ? `หมายเหตุ: ${invoice.note}` : "",
    settings?.recipientName ? `ผู้รับเงิน: ${settings.recipientName}` : "",
    settings?.bankAccount ? `เลขบัญชีธนาคาร: ${settings.bankAccount}` : "",
    "กรุณาโอนเข้าบัญชีธนาคารและตรวจสอบชื่อผู้รับกับยอดเงินก่อนยืนยัน",
    "ขอบคุณค่ะ/ครับ",
  ].filter(Boolean).join("\n");
}

export function InvoicePreview({ invoice, onClose, onSetPaid, onDelete, onEdit, onConfigurePromptPay, promptPaySettings, busy }: Props) {
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [fallbackShare, setFallbackShare] = useState<{ image: Blob; fileName: string; text: string }>();
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentInput, setPaymentInput] = useState(String(invoice.paidAmount ?? (invoice.status === "paid" ? invoice.totalAmount : invoice.totalAmount)));
  const totalExtras = (invoice.extras || []).reduce((sum, item) => sum + Number(item.amount), 0);
  const recordedPaidAmount = Number(invoice.paidAmount ?? (invoice.status === "paid" ? invoice.totalAmount : 0));
  const outstandingAmount = Math.max(0, Number(invoice.balanceAmount ?? invoice.totalAmount - recordedPaidAmount));
  const enteredPayment = Number(paymentInput);
  const paymentBalance = Math.max(0, invoice.totalAmount - (Number.isFinite(enteredPayment) ? enteredPayment : 0));

  async function copyText() {
    const text = invoiceMessage(invoice, promptPaySettings);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  async function shareInvoiceToLine() {
    if (!promptPaySettings || !hasPaymentRecipient(promptPaySettings)) {
      setShareMessage("กรุณาตั้งค่าเลขที่บัญชีธนาคารก่อนแชร์ใบแจ้งหนี้");
      return;
    }
    if (!promptPaySettings.paymentQrImage) {
      setShareMessage("กรุณาอัปโหลด QR จากธนาคารในตั้งค่าบัญชีก่อนแชร์ภาพไป LINE (ระบบไม่สร้าง QR จากเลขบัญชี)");
      return;
    }
    setSharing(true);
    setShareMessage("");
    setFallbackShare(undefined);
    let shareArtifact: { image: Blob; fileName: string; text: string } | undefined;
    try {
      const image = await createInvoiceShareImage(invoice, promptPaySettings, outstandingAmount || invoice.totalAmount);
      const fileName = `roomrent-${invoice.roomNumber}-${invoice.period}.png`;
      const text = invoiceMessage(invoice, promptPaySettings);
      shareArtifact = { image, fileName, text };
      const file = new File([image], fileName, { type: "image/png" });
      if (canShareInvoiceFile(file)) {
        await navigator.share({ files: [file], text, title: `บิลค่าเช่า ${invoice.roomNumber}` });
        setShareMessage("เปิดหน้าต่างแชร์แล้ว เลือก LINE เพื่อส่งข้อความและภาพใบแจ้งหนี้");
      } else {
        setFallbackShare({ image, fileName, text });
        setShareMessage("อุปกรณ์นี้ไม่รองรับการแชร์ไฟล์อัตโนมัติ กรุณาดาวน์โหลดภาพ แล้วเปิด LINE เพื่อแนบภาพและตรวจข้อความก่อนส่ง");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (shareArtifact) {
        setFallbackShare(shareArtifact);
        setShareMessage("Android ไม่อนุญาตแชร์ไฟล์อัตโนมัติ กรุณาดาวน์โหลดภาพ แล้วเปิด LINE เพื่อแนบภาพด้วยตนเอง");
      } else {
        setShareMessage(error instanceof Error ? error.message : "แชร์ภาพไม่สำเร็จ");
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="dialog-scrim invoice-scrim" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <section className="invoice-dialog" role="dialog" aria-modal="true" aria-labelledby="invoice-title">
        <header className="invoice-toolbar">
          <div className="invoice-toolbar-title"><div className="mini-icon"><FileText size={17} /></div><div><span className="eyebrow">ตัวอย่างบิล</span><h2 id="invoice-title">ห้อง {invoice.roomNumber} · {formatPeriod(invoice.period)}</h2></div></div>
          <button className="icon-button" onClick={onClose} aria-label="ปิด"><X size={19} /></button>
        </header>
        <div className="invoice-scroll">
          <article className="printable-invoice">
            <div className="invoice-paper-heading">
              <div className="invoice-brand-symbol">R</div>
              <div><strong>ROOMRENT</strong><span>ใบแจ้งค่าเช่าห้องพักรายเดือน</span></div>
            <div className={`payment-stamp ${invoice.status === "paid" ? "is-paid" : invoice.status === "partial" ? "is-partial" : "is-unpaid"}`}>{invoice.status === "paid" ? "ชำระแล้ว" : invoice.status === "partial" ? "ค้างชำระ" : "รอชำระ"}</div>
            </div>
            <div className="invoice-paper-meta">
              <div><span>ผู้เช่า</span><strong>{invoice.tenantName}</strong><small>ห้อง {invoice.roomNumber}{invoice.phone ? ` · ${invoice.phone}` : ""}</small></div>
              <div className="meta-dates"><span>รอบบิล</span><strong>{formatPeriod(invoice.period)}</strong><small>ครบกำหนด {formatThaiDate(invoice.dueDate)}</small></div>
            </div>
            <div className="invoice-lines">
              <div className="invoice-line invoice-line-head"><span>รายการ</span><span>รายละเอียด</span><span>จำนวนเงิน</span></div>
              <div className="invoice-line"><span>ค่าเช่าห้อง</span><span>ค่าเช่ารายเดือน</span><strong>{formatMoney(invoice.rentAmount)}</strong></div>
              <div className="invoice-line"><span>ค่าน้ำ</span><span>{Number(invoice.waterCurrent).toLocaleString("th-TH")} − {Number(invoice.waterPrevious).toLocaleString("th-TH")} = {Number(invoice.waterUnits).toLocaleString("th-TH")} หน่วย × {formatMoney(invoice.waterRate)}</span><strong>{formatMoney(invoice.waterAmount)}</strong></div>
              <div className="invoice-line"><span>ค่าไฟ</span><span>{Number(invoice.electricCurrent).toLocaleString("th-TH")} − {Number(invoice.electricPrevious).toLocaleString("th-TH")} = {Number(invoice.electricUnits).toLocaleString("th-TH")} หน่วย × {formatMoney(invoice.electricRate)}</span><strong>{formatMoney(invoice.electricAmount)}</strong></div>
              {(invoice.extras || []).map((item, index) => <div className="invoice-line" key={`${item.label}-${index}`}><span>{item.label}</span><span>รายการเพิ่มเติม</span><strong>{formatMoney(item.amount)}</strong></div>)}
              {totalExtras === 0 && <div className="invoice-line invoice-line-muted"><span>ยอดค่าใช้จ่ายเพิ่มเติม</span><span>—</span><strong>{formatMoney(0)}</strong></div>}
            </div>
            <div className="invoice-total"><span>ยอดรวมสุทธิ</span><strong>{formatMoney(invoice.totalAmount)}</strong></div>
            {recordedPaidAmount > 0 && <div className="invoice-payment-paid">รับชำระแล้ว {formatMoney(recordedPaidAmount)} · คงค้าง {formatMoney(outstandingAmount)}</div>}
            {invoice.note && <div className="invoice-note"><span>หมายเหตุ</span><p>{invoice.note}</p></div>}
            {invoice.status !== "paid" ? (
              <section className="invoice-payment" aria-label="บัญชีธนาคารสำหรับชำระบิล">
                <div className="invoice-payment-heading">
                  <div><span>โอนเข้าบัญชีธนาคาร</span><strong>{promptPaySettings?.recipientName ?? "ยังไม่ได้ตั้งค่าผู้รับเงิน"}</strong></div>
                  <button className="text-button no-print" onClick={onConfigurePromptPay}><Settings2 size={14} />{promptPaySettings ? "แก้ไขบัญชีธนาคาร" : "ตั้งค่าบัญชีธนาคาร"}</button>
                </div>
                {promptPaySettings
                  ? <PromptPayQr settings={promptPaySettings} amount={outstandingAmount || invoice.totalAmount} />
                  : <div className="promptpay-not-configured"><QrCode size={24} /><span>ตั้งค่าเลขที่บัญชีธนาคารเพื่อแสดงข้อมูลการโอนในบิลนี้</span></div>}
              </section>
            ) : (
              <div className="invoice-payment-paid">บิลนี้ชำระครบแล้ว · ซ่อน QR เพื่อป้องกันการชำระซ้ำ</div>
            )}
            <footer className="invoice-paper-footer"><span>ออกบิล {formatThaiDate(invoice.issuedAt)}</span><span>ขอบคุณที่ใช้บริการ</span></footer>
          </article>
        </div>
        <footer className="invoice-actions">
          {invoice.status === "unpaid" && <button className="button button-outline" onClick={() => onEdit(invoice)}><Pencil size={16} />แก้ไขบิล</button>}
          {invoice.status === "unpaid" && !(invoice.paidAmount ?? 0) && <button className="button button-outline invoice-delete-button" disabled={busy} onClick={() => onDelete(invoice)}><Trash2 size={16} />ลบบิล</button>}
          <button className="button button-quiet" onClick={copyText}><Copy size={16} />{copied ? "คัดลอกแล้ว" : "คัดลอกข้อความ"}</button>
          <button className="button line-button" disabled={sharing} onClick={() => void shareInvoiceToLine()}><Share2 size={16} />{sharing ? "กำลังเตรียมภาพ…" : "ส่งใบแจ้งหนี้ไป LINE"}</button>
          <button className="button button-outline print-button" onClick={() => window.print()}><Printer size={16} />พิมพ์ / บันทึก PDF</button>
          <button className={`button ${invoice.status === "paid" ? "button-quiet" : "button-primary"}`} disabled={busy} onClick={() => invoice.status === "paid" ? onSetPaid(invoice, 0) : setPaymentDialogOpen(true)}><Check size={16} />{invoice.status === "paid" ? "ยกเลิกชำระ" : "บันทึกการชำระเงิน"}</button>
        </footer>
        {shareMessage && <p className="invoice-share-message" role="status">{shareMessage}</p>}
        {fallbackShare && <div className="invoice-share-fallback no-print" aria-label="ตัวเลือกแชร์สำรอง">
          <button className="button button-outline" onClick={() => downloadInvoiceImage(fallbackShare.image, fallbackShare.fileName)}><Download size={15} />ดาวน์โหลดภาพใบแจ้งหนี้</button>
          <button className="button line-button" onClick={() => window.open(getLineShareUrl(fallbackShare.text), "_blank", "noopener,noreferrer")}><ExternalLink size={15} />เปิด LINE พร้อมข้อความ</button>
          <small>หลังดาวน์โหลด ให้เลือกแนบภาพจากโฟลเดอร์ Downloads ในห้องแชต LINE</small>
        </div>}
      </section>
      {paymentDialogOpen && <div className="dialog-scrim payment-scrim" role="presentation" onMouseDown={event => event.target === event.currentTarget && setPaymentDialogOpen(false)}>
        <section className="dialog-panel payment-record-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-record-title">
          <header className="dialog-header"><div><span className="eyebrow">บันทึกการรับเงิน</span><h2 id="payment-record-title">ยอดชำระบิล</h2></div><button className="icon-button" onClick={() => setPaymentDialogOpen(false)} aria-label="ปิด"><X size={19} /></button></header>
          <div className="payment-record-body">
            <div className="payment-summary-row"><span>ยอดเต็มตามบิล</span><strong>{formatMoney(invoice.totalAmount)}</strong></div>
            <label className="field"><span>{recordedPaidAmount > 0 ? "ยอดชำระสะสมทั้งหมด" : "ยอดที่รับชำระจริง"} <i>*</i></span><div className="input-suffix"><input type="number" min="0" max={invoice.totalAmount} step="0.01" value={paymentInput} onChange={event => setPaymentInput(event.target.value)} autoFocus /><b>บาท</b></div></label>
            <button type="button" className="text-button" onClick={() => setPaymentInput(String(invoice.totalAmount))}>รับเต็มจำนวน {formatMoney(invoice.totalAmount)}</button>
            <div className={`payment-balance-preview ${paymentBalance > 0 ? "has-balance" : "is-settled"}`}><span>ยอดคงค้างหลังรับเงิน</span><strong>{formatMoney(paymentBalance)}</strong></div>
            {paymentBalance > 0 && <p className="history-footnote">ยอดคงค้างจะถูกนำไปบวกในบิลเดือนถัดไปโดยอัตโนมัติ</p>}
          </div>
          <footer className="dialog-footer"><button type="button" className="button button-quiet" onClick={() => setPaymentDialogOpen(false)}>ยกเลิก</button><button type="button" className="button button-primary" disabled={!Number.isFinite(enteredPayment) || enteredPayment < 0 || enteredPayment > invoice.totalAmount || busy} onClick={() => { onSetPaid(invoice, enteredPayment); setPaymentDialogOpen(false); }}>บันทึกยอดชำระ <Check size={16} /></button></footer>
        </section>
      </div>}
    </div>
  );
}
