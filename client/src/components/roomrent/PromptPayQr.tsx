import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { formatMoney, type PromptPaySettings } from "./types";
import { createPromptPayPayload, isValidPromptPayId } from "./promptpay";

type Props = {
  settings: PromptPaySettings;
  amount: number;
};

export function PromptPayQr({ settings, amount }: Props) {
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState("");
  const hasPromptPayId = isValidPromptPayId(settings.id);
  const bankAccount = settings.bankAccount ?? "";

  useEffect(() => {
    let current = true;
    setDataUrl("");
    setError("");

    if (!hasPromptPayId) return () => { current = false; };

    try {
      const payload = createPromptPayPayload(settings.id);
      void QRCode.toDataURL(payload, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 300,
        color: { dark: "#111816", light: "#ffffff" },
      }).then(result => {
        if (current) setDataUrl(result);
      }).catch(() => {
        if (current) setError("สร้าง QR ไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า PromptPay");
      });
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "สร้าง QR ไม่สำเร็จ");
    }

    return () => { current = false; };
  }, [settings.id, amount, hasPromptPayId]);

  if (!hasPromptPayId) {
    return (
      <div className="promptpay-bank-transfer" aria-live="polite">
        <span className="promptpay-qr-label">โอนเข้าบัญชีธนาคาร</span>
        <strong>{settings.recipientName}</strong>
        <span>เลขที่บัญชี {bankAccount}</span>
        <small>เลขบัญชีธนาคารทั่วไปไม่สามารถสร้าง PromptPay QR แบบระบุยอดได้ กรุณาตรวจสอบชื่อและเลขบัญชีก่อนโอน</small>
      </div>
    );
  }

  return (
    <div className="promptpay-qr-block" aria-live="polite">
      <div className="promptpay-qr-image">
        {dataUrl
          ? <img src={dataUrl} alt={`QR PromptPay สำหรับบิล ${formatMoney(amount)} รับโดย ${settings.recipientName} และกรอกยอดได้ในแอปธนาคาร`} />
          : <span className={error ? "promptpay-qr-error" : "promptpay-qr-loading"}>{error || "กำลังสร้าง QR…"}</span>}
      </div>
      <div className="promptpay-qr-details">
        <span className="promptpay-qr-label">สแกน QR แล้วกรอกยอดชำระ</span>
        <strong>{formatMoney(amount)}</strong>
        <span>ผู้รับเงิน: {settings.recipientName}</span>
        <small>PromptPay ····{settings.id.slice(-4)}</small>
        {bankAccount && <small>บัญชีธนาคาร ····{bankAccount.slice(-4)}</small>}
        <small className="promptpay-qr-hint">QR ไม่ล็อกยอดเงิน · ตรวจสอบและแก้ไขยอดในแอปธนาคารก่อนยืนยัน</small>
      </div>
    </div>
  );
}
