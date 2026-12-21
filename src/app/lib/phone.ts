// The one rule for phone numbers. The same file is in both apps.

/** The whole number with its country code, as WhatsApp wants it. Null when it is not a whole number. */
export const fullPhone = (phone?: string | null): string | null => {
  if (!phone || !/^\+?[\d\s().-]+$/.test(phone.trim())) return null;
  let digits = phone.replace(/\D/g, "");
  const abroad = phone.trim().startsWith("+") || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  // Numbers typed the local way are Nigerian: 0803 000 0001, or 803 000 0001.
  if (!abroad && /^0[789]\d{9}$/.test(digits)) digits = `234${digits.slice(1)}`;
  else if (!abroad && /^[789]\d{9}$/.test(digits)) digits = `234${digits}`;
  if (digits.startsWith("2340")) digits = `234${digits.slice(4)}`;
  if (digits.startsWith("234")) return digits.length === 13 ? digits : null;
  return (abroad && digits.length >= 8 && digits.length <= 15) ? digits : null;
};

export const PHONE_HELP = "Write the whole number, such as 0803 000 0001. For a number outside Nigeria, start with + and the country code.";
