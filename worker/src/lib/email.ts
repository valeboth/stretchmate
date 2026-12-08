const GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

// Identity used for uniqueness: case-insensitive, without "+tag", and without dots for Gmail
// (Gmail delivers ion.popescu+x@gmail.com to ionpopescu@gmail.com).
export function canonicalEmail(email: string): string {
  const [rawLocal = '', rawDomain = ''] = email.trim().toLowerCase().split('@');
  let local = rawLocal.split('+')[0]!;
  let domain = rawDomain;
  if (GMAIL_DOMAINS.has(domain)) {
    local = local.replaceAll('.', '');
    domain = 'gmail.com';
  }
  return `${local}@${domain}`;
}
