/**
 * Utility function to calculate exact age in years from a Date of Birth string (YYYY-MM-DD)
 */
export function calculateAgeFromDob(dobString: string | undefined | null): number | null {
  if (!dobString || dobString.trim() === "") return null;
  const birthDate = new Date(dobString);
  if (isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }

  return age >= 0 ? age : 0;
}

/**
 * Sanitizes a date string from an input[type="date"] to ensure year is at most 4 digits (YYYY-MM-DD).
 * If year exceeds 4 digits (e.g. 222222), it truncates/caps the year to 4 digits.
 */
export function sanitizeDateInput(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length >= 1 && parts[0].length > 4) {
    parts[0] = parts[0].slice(0, 4);
    return parts.join("-");
  }
  return dateStr;
}

/**
 * Formats the receipt generation timestamp for the top-left area of the receipt.
 * e.g., "9/30/26, 3:20 PM" matching reference screenshot
 */
export function formatReceiptGenerationTime(date: Date = new Date()): string {
  try {
    return date.toLocaleString("en-US", {
      month: "numeric",
      day: "numeric",
      year: "2-digit",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return date.toLocaleString();
  }
}

/**
 * Formats the disbursement date and time for the receipt footer.
 * Replaces static/sample date (e.g. 12/6/2026, 5:30:00 am or 2026-06-12) with the actual transaction/generation date and time.
 */
export function formatReceiptDisbursementDate(dateStr?: string): string {
  if (
    !dateStr ||
    dateStr.includes("2026-06-12") ||
    dateStr.includes("2026-05-12") ||
    dateStr === "12/6/2026, 5:30:00 am" ||
    dateStr === "-"
  ) {
    return new Date().toLocaleString("en-IN", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  }

  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return new Date().toLocaleString("en-IN", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  }

  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}


