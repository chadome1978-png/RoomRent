import { useState } from "react";
import { Landmark, X } from "lucide-react";
import type { PromptPaySettings } from "./types";
import { isValidBankAccount, normalizeBankAccount } from "./promptpay";
import { getPromptPayStorageDisclosure } from "./storageCopy";

type Props = {
  isSharedDataset: boolean;
  settings?: PromptPaySettings;
  onClose: () => void;
  onSave: (settings: PromptPaySettings) => void;
};

export function PromptPaySettingsDialog({ isSharedDataset, settings, onClose, onSave }: Props) {
  const storageDisclosure = getPromptPayStorageDisclosure(isSharedDataset);
  const [bankAccount, setBankAccount] = useState(settings?.bankAccount ?? "");
  const [recipientName, setRecipientName] = useState(settings?.recipientName ?? "");
  const [paymentQrImage, setPaymentQrImage] = useState(settings?.paymentQrImage ?? "");
  const [error, setError] = useState("");

  async function readPaymentQr(file: File) {
    if (!file.type.match(/^image\/(png|jpeg|webp)$/)) {
      setError("กรุณาเลือกไฟล์ QR รูปแบบ PNG, JPG หรือ WebP");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("ไฟล์ QR ต้องมีขนาดไม่เกิน 5 MB");
      return;
    }
    try {
      const source = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("อ่านไฟล์ไม่สำเร็จ"));
        reader.onerror = () => reject(new Error("อ่านไฟล์ไม่สำเร็จ"));
        reader.readAsDataURL(file);
      });
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("อ่านรูป QR ไม่สำเร็จ"));
        element.src = source;
      });
      const size = Math.min(700, Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("อุปกรณ์ไม่รองรับการประมวลผลรูป QR");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size, size);
      const scale = Math.min(size / image.naturalWidth, size / image.naturalHeight);
      const width = Math.round(image.naturalWidth * scale);
      const height = Math.round(image.naturalHeight * scale);
      context.drawImage(image, Math.round((size - width) / 2), Math.round((size - height) / 2), width, height);
      const compressed = canvas.toDataURL("image/png");
      if (compressed.length > 350_000) throw new Error("รูป QR มีขนาดใหญ่เกินไป กรุณาใช้ภาพที่ชัดและตัดขอบส่วนเกินออก");
      setPaymentQrImage(compressed);
      setError("");
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : "อ่านรูป QR ไม่สำเร็จ");
    }
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedBankAccount = normalizeBankAccount(bankAccount);
    const normalizedName = recipientName.trim();
    if (!isValidBankAccount(normalizedBankAccount)) {
      setError("กรุณาระบุเลขที่บัญชีธนาคารเป็นตัวเลข 6–20 หลัก");
      return;
    }
    if (!normalizedName) {
      setError("กรุณาระบุชื่อผู้รับเงินเพื่อให้ผู้เช่าตรวจสอบก่อนชำระ");
      return;
    }
    if (normalizedName.length > 80) {
      setError("ชื่อผู้รับเงินต้องไม่เกิน 80 ตัวอักษร");
      return;
    }
    onSave({ id: "", recipientName: normalizedName, bankAccount: normalizedBankAccount, paymentQrImage: paymentQrImage || undefined });
  }

  return (
    <div className="dialog-scrim" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <section className="dialog-panel payment-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="promptpay-settings-title">
        <header className="dialog-header">
          <div>
            <span className="eyebrow">ตั้งค่ารับชำระ</span>
            <h2 id="promptpay-settings-title"><Landmark size={20} />บัญชีธนาคารสำหรับรับชำระ</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="ปิด"><X size={19} /></button>
        </header>
        <form className="dialog-form payment-settings-form" onSubmit={save}>
          <div className="payment-settings-notice">
            <strong>{storageDisclosure.title}</strong>
            <span>{storageDisclosure.description}</span>
          </div>
          <label className="field">
            <span>เลขที่บัญชีธนาคาร *</span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              value={bankAccount}
              onChange={event => { setBankAccount(event.target.value); setError(""); }}
              placeholder="กรอกเลขบัญชี 6–20 หลัก"
              aria-invalid={Boolean(error)}
            />
          </label>
          <p className="payment-settings-help">ระบบจะแสดงเลขบัญชีนี้บนใบแจ้งหนี้และภาพที่แชร์ไป LINE สำหรับโอนผ่าน Mobile Banking โดยตรง</p>
          <label className="field">
            <span>QR จากธนาคารสำหรับสแกนจ่าย (ถ้ามี)</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => { const file = event.target.files?.[0]; if (file) void readPaymentQr(file); event.currentTarget.value = ""; }} />
          </label>
          <div className="payment-qr-upload-help">อัปโหลด QR ที่สร้างจากแอปธนาคารเท่านั้น ระบบจะไม่สร้าง QR จากเลขบัญชี และ QR ที่ผูกยอด/วันหมดอายุต้องอัปโหลดใหม่ทุกครั้ง</div>
          {paymentQrImage && <div className="payment-qr-upload-preview"><img src={paymentQrImage} alt="ตัวอย่าง QR สำหรับรับชำระ" /><button type="button" className="text-button" onClick={() => setPaymentQrImage("")}>ลบรูป QR</button></div>}
          <label className="field">
            <span>ชื่อผู้รับเงินที่ต้องการให้แสดงบนบิล *</span>
            <input
              type="text"
              maxLength={80}
              autoComplete="name"
              value={recipientName}
              onChange={event => { setRecipientName(event.target.value); setError(""); }}
              placeholder="ชื่อบัญชีหรือชื่อผู้รับเงิน"
            />
          </label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="dialog-footer">
            <button className="button button-quiet" type="button" onClick={onClose}>ยกเลิก</button>
            <button className="button button-primary" type="submit">บันทึกบัญชีธนาคาร</button>
          </div>
        </form>
      </section>
    </div>
  );
}
