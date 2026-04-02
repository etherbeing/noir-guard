export interface PasswordOptions {
  length: number;
  includeUppercase: boolean;
  includeLowercase: boolean;
  includeNumbers: boolean;
  includeSymbols: boolean;
  excludeSimilar: boolean;
  excludeAmbiguous: boolean;
}

export interface PasswordStrength {
  score: number; // 0-4 (very weak to very strong)
  entropy: number;
  feedback: string[];
  crackTime: string;
}

export const PASSWORD_GENERATION_ALGORITHM =
  'Web Crypto CSPRNG using crypto.getRandomValues with rejection sampling and a Fisher-Yates shuffle';

const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*()_+-=[]{}|;:,.<>?';
const SIMILAR_CHARS = 'il1Lo0O';
const AMBIGUOUS_CHARS = '{}[]()/\\\'"`~,;:.<>';

export function generatePassword(options: PasswordOptions): string {
  const sanitizeCharset = (charset: string) => {
    let next = charset;
    if (options.excludeSimilar) {
      next = next.split('').filter((char) => !SIMILAR_CHARS.includes(char)).join('');
    }
    if (options.excludeAmbiguous) {
      next = next.split('').filter((char) => !AMBIGUOUS_CHARS.includes(char)).join('');
    }
    return next;
  };

  const groups = [
    options.includeLowercase ? sanitizeCharset(LOWERCASE) : '',
    options.includeUppercase ? sanitizeCharset(UPPERCASE) : '',
    options.includeNumbers ? sanitizeCharset(NUMBERS) : '',
    options.includeSymbols ? sanitizeCharset(SYMBOLS) : ''
  ].filter(Boolean);

  const fallbackGroup = sanitizeCharset(LOWERCASE);
  const requiredGroups = groups.length ? groups : [fallbackGroup];
  const charset = requiredGroups.join('');

  const pickIndex = (limit: number) => {
    if (limit <= 0) return 0;
    const maxUint32 = 0x100000000;
    const threshold = maxUint32 - (maxUint32 % limit);
    const buffer = new Uint32Array(1);
    do {
      crypto.getRandomValues(buffer);
    } while (buffer[0] >= threshold);
    return buffer[0] % limit;
  };

  const pickChar = (source: string) => source[pickIndex(source.length)];

  const passwordChars: string[] = requiredGroups.map((group) => pickChar(group));

  while (passwordChars.length < options.length) {
    passwordChars.push(pickChar(charset));
  }

  for (let index = passwordChars.length - 1; index > 0; index -= 1) {
    const swapIndex = pickIndex(index + 1);
    [passwordChars[index], passwordChars[swapIndex]] = [passwordChars[swapIndex], passwordChars[index]];
  }

  return passwordChars.slice(0, options.length).join('');
}

export function evaluatePassword(password: string): PasswordStrength {
  let score = 0;
  const feedback: string[] = [];
  let entropy: number;

  // Length check
  if (password.length < 8) {
    feedback.push('Password is too short');
  } else if (password.length >= 12) {
    score += 1;
  }

  // Character variety
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSymbols = /[!@#$%^&*()_+\-=[]{}|;:,.<>?]/.test(password);

  const varietyCount = [hasLower, hasUpper, hasNumbers, hasSymbols].filter(Boolean).length;
  entropy = password.length * Math.log2(varietyCount * 26 + (hasNumbers ? 10 : 0) + (hasSymbols ? 32 : 0));

  if (varietyCount >= 4) {
    score += 2;
  } else if (varietyCount >= 2) {
    score += 1;
  } else {
    feedback.push('Use a mix of character types');
  }

  // Common patterns
  if (/(.)\1{2,}/.test(password)) {
    feedback.push('Avoid repeated characters');
    score = Math.max(0, score - 1);
  }

  if (/123|abc|qwe|password|admin/i.test(password)) {
    feedback.push('Avoid common sequences or words');
    score = 0;
  }

  // Dictionary words
  const commonWords = ['password', 'admin', 'user', 'login', 'welcome', 'letmein', 'monkey', 'dragon', 'qwerty'];
  if (commonWords.some(word => password.toLowerCase().includes(word))) {
    feedback.push('Avoid dictionary words');
    score = Math.max(0, score - 1);
  }

  // Calculate crack time (simplified)
  const guessesPerSecond = 1000000000; // 1 billion guesses/sec
  const secondsToCrack = Math.pow(2, entropy) / guessesPerSecond;
  let crackTime = 'instantly';

  if (secondsToCrack > 60) crackTime = `${Math.round(secondsToCrack / 60)} minutes`;
  if (secondsToCrack > 3600) crackTime = `${Math.round(secondsToCrack / 3600)} hours`;
  if (secondsToCrack > 86400) crackTime = `${Math.round(secondsToCrack / 86400)} days`;
  if (secondsToCrack > 31536000) crackTime = `${Math.round(secondsToCrack / 31536000)} years`;

  if (score >= 3) {
    feedback.push('Strong password!');
  } else if (score >= 2) {
    feedback.push('Good password, but could be stronger');
  } else if (score >= 1) {
    feedback.push('Weak password');
  } else {
    feedback.push('Very weak password');
  }

  return {
    score: Math.min(4, Math.max(0, score)),
    entropy: Math.round(entropy),
    feedback,
    crackTime
  };
}

export function findDuplicatePasswords(credentials: { password: string; name: string }[]): {
  duplicates: Array<{ password: string; credentials: string[] }>;
  totalDuplicates: number;
} {
  const passwordMap = new Map<string, string[]>();

  credentials.forEach(cred => {
    if (!passwordMap.has(cred.password)) {
      passwordMap.set(cred.password, []);
    }
    passwordMap.get(cred.password)!.push(cred.name);
  });

  const duplicates = Array.from(passwordMap.entries())
    .filter(([_, names]) => names.length > 1)
    .map(([password, names]) => ({ password, credentials: names }));

  return {
    duplicates,
    totalDuplicates: duplicates.reduce((sum, dup) => sum + dup.credentials.length, 0)
  };
}
