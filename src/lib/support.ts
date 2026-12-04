export const SUPPORT_WHATSAPP = "923301068874";
export const SUPPORT_WHATSAPP_DISPLAY = "+92 330 1068874";

export function supportWhatsAppLink(email = "") {
  const clean = email.trim();
  const text = `Assalam o Alaikum, I forgot my Novels Forever password.${clean ? ` My account email is: ${clean}` : " My account email is: "}`;
  return `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
