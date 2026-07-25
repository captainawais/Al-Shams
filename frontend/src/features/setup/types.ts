export interface SetupStatus {
  is_configured: boolean;
}

export interface SetupInitializeInput {
  business_name: string;
  business_type?: string;
  owner_name?: string;
  phone?: string;
  whatsapp?: string;
  /** Mandatory — becomes the Owner account's real, verified recovery email. */
  email: string;
  /** The code sent to `email` via `setupService.requestOtp()` — blank skips verification. */
  otp_code: string;
  address?: string;
  logo?: File | null;
  language?: string;
  currency?: string;
  printer_name?: string;
  printer_paper_width?: number;
  printer_paper_height?: number;
  receipt_header?: string;
  receipt_footer?: string;
  admin_username: string;
  admin_password: string;
}
