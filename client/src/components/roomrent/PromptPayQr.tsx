import { formatMoney, type PromptPaySettings } from "./types";

type Props = {
  settings: PromptPaySettings;
  amount: number;
};

export function PromptPayQr({ settings, amount }: Props) {
  const bankAccount = settings.bankAccount ?? "";

  return (
    <div className="promptpay-bank-transfer" aria-live="polite">
      <span className="promptpay-qr-label">โอนเข้าบัญชีธนาคาร</span>
      <strong>{settings.recipientName}</strong>
      <span>เลขที่บัญชี {bankAccount}</span>
      <strong>{formatMoney(amount)}</strong>
      <small>กรุณาโอนตามยอดค้างชำระ ตรวจสอบชื่อผู้รับและยอดเงินก่อนยืนยัน</small>
    </div>
  );
}
