import { apiGet, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { SetupInitializeInput, SetupStatus } from "./types";

/**
 * First-run setup service. Deliberately bypasses the mock adapter — this
 * screen only exists to talk to the real backend before any business data
 * (or session) exists, so there is nothing meaningful to mock.
 */
export const setupService = {
  status(): Promise<SetupStatus> {
    return apiGet<SetupStatus>(endpoints.setup.status);
  },

  /** Email a verification code to the prospective Owner's address. */
  requestOtp(email: string): Promise<{ status: string }> {
    return apiPost<{ status: string }>(endpoints.setup.requestOtp, { email });
  },

  initialize(input: SetupInitializeInput): Promise<{ status: string }> {
    const form = new FormData();
    form.append("business_name", input.business_name);
    if (input.business_type) form.append("business_type", input.business_type);
    if (input.owner_name) form.append("owner_name", input.owner_name);
    if (input.phone) form.append("phone", input.phone);
    if (input.whatsapp) form.append("whatsapp", input.whatsapp);
    form.append("email", input.email);
    form.append("otp_code", input.otp_code);
    if (input.address) form.append("address", input.address);
    if (input.logo) form.append("logo", input.logo);
    if (input.language) form.append("language", input.language);
    if (input.currency) form.append("currency", input.currency);
    if (input.printer_name) form.append("printer_name", input.printer_name);
    if (input.printer_paper_width) {
      form.append("printer_paper_width", String(input.printer_paper_width));
    }
    if (input.printer_paper_height) {
      form.append("printer_paper_height", String(input.printer_paper_height));
    }
    if (input.receipt_header) form.append("receipt_header", input.receipt_header);
    if (input.receipt_footer) form.append("receipt_footer", input.receipt_footer);
    form.append("admin_username", input.admin_username);
    form.append("admin_password", input.admin_password);

    return apiPost<{ status: string }>(endpoints.setup.initialize, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};
