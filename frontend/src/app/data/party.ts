/**
 * Official details of the party. Fill in what the certificate says and it
 * appears on the About page. Leave a line empty and it is not shown.
 */
export const REGISTRATION = {
  number: '',      // the number on the certificate
  date: '',        // for example '15 December 2026'
  registeredBy: '', // for example 'Registrar of Societies'
};

/**
 * Bank accounts for donations, exactly as the bank wrote them. Until there is
 * a confirmed account here, the donation page asks donors to write to us:
 * a wrong number would send their money to a stranger.
 */
export const BANK_ACCOUNTS: { label: string; name: string; account: string; branch: string; swift: string }[] = [];
