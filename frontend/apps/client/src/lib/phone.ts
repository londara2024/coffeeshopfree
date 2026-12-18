const KHMER_DIGITS = "០១២៣៤៥៦៧៨៩";

/** Convert Khmer digits to ASCII and drop spaces, dashes, dots and brackets. */
export function normalizePhone(input: string): string {
  return input
    .replace(/[០-៩]/g, (d) => String(KHMER_DIGITS.indexOf(d)))
    .replace(/[\s\-().]/g, "");
}

/** 8–15 digits, as required by the API. */
export function isValidPhone(phone: string): boolean {
  return /^\d{8,15}$/.test(phone);
}

export const PHONE_ERROR = "សូមបញ្ចូលលេខទូរស័ព្ទឲ្យបានត្រឹមត្រូវ (៨ ដល់ ១៥ ខ្ទង់)";
