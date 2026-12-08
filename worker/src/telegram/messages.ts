export const tgText = {
  signupRequest: (name: string, email: string) => `${name} (${email}) vrea cont`,
  approved: (name: string) => `✅ Aprobat: ${name}`,
  forgotRequest: (name: string, email: string) => `${name} (${email}) a uitat parola`,
  resetLinkFor: (name: string, url: string) => `🔑 Link de resetare pentru ${name} (valabil o oră, trimite-i-l):\n${url}`,
  rejected: (name: string) => `❌ Respins: ${name}`,
  alreadyHandled: 'Cererea a fost deja procesată.',
  noPending: 'Nu există conturi în așteptare.',
  noUsers: 'Nu există conturi aprobate.',
  userLine: (name: string, email: string, lastSession: string | null) =>
    `• ${name} (${email}) — ultima sesiune: ${lastSession ? lastSession.slice(0, 10) : 'niciodată'}`,
  revoked: (email: string) => `Accesul pentru ${email} a fost revocat și sesiunile au fost șterse.`,
  resetLink: (email: string, url: string) => `Link de resetare pentru ${email} (valabil o oră):\n${url}`,
  userNotFound: (email: string) => `Nu există cont cu emailul ${email}.`,
  usage: (command: string) => `Folosire: ${command} <email>`,
  help: 'Comenzi: /pending, /users, /revoke <email>, /reset <email>, /checkvideos',
  videoProblems: (lines: string[]) => `Video-uri care nu mai merg (rulează din nou curate-videos pentru ele):\n${lines.join('\n')}`,
  videoProblemLine: (name: string, youtubeId: string, status: string) =>
    `• ${name} (${youtubeId}): ${status === 'broken' ? 'șters' : 'embed dezactivat'}`,
  videosOk: (count: number) => `Toate video-urile sunt ok (${count} verificate).`,
};
