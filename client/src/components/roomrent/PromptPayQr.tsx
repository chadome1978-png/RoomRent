import { formatMoney, type PromptPaySettings } from "./types";

type Props = {
  settings: PromptPaySettings;
  amount: number;
};

export function PromptPayQr({ settings, amount }: Props) {
  const bankAccount = settings.bankAccount ?? "";

  return (
    <div className={`promptpay-bank-transfer${settings.paymentQrImage ? " has-bank-qr" : ""}`} aria-live="polite">
      {settings.paymentQrImage && <div className="bank-payment-qr"><img src={settings.paymentQrImage} alt="QR จากธนาคารสำหรับสแกนจ่าย" /></div>}
      <div className="bank-payment-details">
        <span className="promptpay-qr-label">โอนเข้าบัญชีธนาคาร</span>
        <strong>{settings.recipientName}</strong>
        <span>เลขที่บัญชี {bankAccount}</span>
        <strong>{formatMoney(amount)}</strong>
        <small>{settings.paymentQrImage ? "สแกน QR จากธนาคาร แล้วตรวจสอบยอดและชื่อผู้รับก่อนยืนยัน" : "กรุณาโอนตามยอดค้างชำระ ตรวจสอบชื่อผู้รับและยอดเงินก่อนยืนยัน"}</small>
      </div>
    </div>
  );
}
