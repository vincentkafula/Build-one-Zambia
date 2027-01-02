import { LegalPage, type LegalSection } from '../../components/LegalPage';

const SECTIONS: LegalSection[] = [
  { title: 'Who is responsible for your information', body: [
    'Build One Zambia ("BOZ", "we", "us" or "our") decides how and why your personal information is used on www.bozplans.org. In the Data Protection Act No. 3 of 2021 this role is called the data controller.',
    'Our address is Plot 3456, Independence Avenue, Lusaka, Zambia. For any question about your information, write to privacy@bozplans.org.',
  ] },
  { title: 'The law we follow', body: [
    'Article 17 of the Constitution of Zambia protects your privacy. The Data Protection Act No. 3 of 2021 sets the rules for handling personal information. We also follow the Electronic Communications and Transactions Act No. 4 of 2021 when we send you messages or sell to you online.',
  ] },
  { title: 'Information we collect', body: [
    'We ask only for what each service needs. Depending on what you do on this website, this may include:',
    [
      'Members: your name, date of birth, gender, phone number, email address, home address, NRC number, voter card number, province, district, constituency, ward and polling station, copies of your NRC, voter card and proof of address, and a photo of your face (selfie).',
      'Polling agents and election managers: the details above, together with your place of birth, chief or traditional authority, education, school certificate, proof of address and, for some roles, police clearance.',
      'Cooperatives: the contact details of the group and the details of its members.',
      'Chambers of commerce, international parties and interns: contact, organisation and application details.',
      'Donors: your name, email address, phone number, NRC number if you give it, whether you are a Zambian citizen or resident, and the amount you give.',
      'Shop customers: your name, phone number, email address, delivery address, what you ordered and any return request.',
      'People who write to us: your message and contact details.',
      'People who use the assistant on this website: what you write in the conversation and, if you apply for membership there, your name, phone number, province, district, constituency and ward. The assistant is automatic. Please do not write your NRC number or other private details in it.',
      'People who speak with the AI assistant of Vincent Kafula: your question, for as long as the conversation runs. We do not record your voice, and we do not keep the conversation unless you agree to that first. If the assistant cannot answer a question, we may save that one question for up to 90 days so that we can teach it the answer. We do not save your name with it and we take out long numbers and email addresses. The window tells you before you start if this is on. You hear a copy of his voice that was made with a computer, with his permission. In a video conversation you may also see recordings that he made himself. Your own camera picture stays on your device. You never speak with Vincent Kafula live.',
      'If you allow it when you apply, the party office may write to you on WhatsApp about your application. A person writes these messages. WhatsApp belongs to Meta, which handles them under its own privacy policy. Tell us at any time if you want us to stop.',
      'Every visitor: technical information such as your internet address and security records, which we use to protect the website and stop misuse.',
    ],
    'We never see or keep your full card number or mobile money PIN. Payments are handled by Flutterwave.',
  ] },
  { title: 'Sensitive personal information', body: [
    'Belonging to a political party shows your political opinion. The Data Protection Act treats political opinions, and some other details such as sex and ethnic origin, as sensitive personal data that needs special care.',
    'We use this information only for the reason you gave it to us. We limit who can see it, we do not sell it, and we do not publish a list of our members. We use your selfie to check that the application is yours. We do not run facial recognition on it.',
  ] },
  { title: 'Why we use your information', body: [
    [
      'To process your application, check your identity and prevent people from registering twice.',
      'To give you an account, a membership number, a card or a certificate.',
      'To choose, train and assign polling agents and election managers.',
      'To take donations, issue receipts and keep proper financial records.',
      'To deliver your orders and handle returns and refunds.',
      'To answer you and send messages you need, such as verification codes.',
      'To send you campaign news, only if you have agreed.',
      'To keep the website safe, investigate misuse and obey the law.',
    ],
  ] },
  { title: 'Our legal reasons for using it', body: [
    'The law allows us to use your information when you have given consent, when we need it for an agreement with you (such as a shop order), when the law requires it, or when we have a fair and legitimate reason that does not override your rights.',
    'You may take back your consent at any time by writing to privacy@bozplans.org. This does not change what we did before you took it back. If we can no longer use certain details, we may not be able to continue your membership or application.',
  ] },
  { title: 'Who can see your information', body: [
    'Inside BOZ, only people who need it for their work may see it, such as administrators and the managers responsible for your area. We share information with others only when it is needed:',
    [
      'Flutterwave, to process payments;',
      'Twilio, to send verification codes and SMS messages;',
      'Resend, to send emails;',
      'Anthropic, whose software helps our assistant to answer general questions. It receives your question, never your membership application;',
      'The maker of your browser (for example Google, Microsoft or Apple), if you speak with the AI assistant. Your browser may send your voice to it to turn it into words. You can write your question if you do not want this;',
      'Anam, if you start a video call with the AI assistant. It makes the moving picture and receives your internet address, which every video connection needs. It does not receive your voice, your camera or your words;',
      'Tavus, if the AI assistant shows a moving face and you choose to use it. It then receives your voice, and your picture if you switch your camera on;',
      'Railway, which hosts this website and its database;',
      'suppliers and couriers, who receive the name, phone number and address needed to deliver an order; and',
      'courts, the police, the Electoral Commission of Zambia or other public bodies, when the law requires it.',
    ],
    'Membership cards and certificates can be checked on this website. Anyone who has your membership or certificate number, for example because you showed them your card, can see your name, your area, and your membership level or position. Please share your card only with people you trust.',
    'We do not sell or rent your personal information to anyone, and we do not give our member list to other parties or to companies.',
  ] },
  { title: 'Where your information is kept', body: [
    'Some of the companies named above keep or handle information on servers outside Zambia. This includes the company that hosts this website and its database.',
    'Sections 70 and 71 of the Data Protection Act set strict rules for keeping personal information outside Zambia, above all for sensitive information. If you do not want your information to be handled outside Zambia, please do not fill in the forms on this website. Contact us at info@bozplans.org and ask how else you can take part.',
  ] },
  { title: 'How long we keep it', body: [
    'We keep your information only for as long as we need it for the reason we collected it, or for as long as the law requires, for example for financial records. When you leave the party or your application ends, you may ask us to delete your information. We will do so unless the law requires us to keep it.',
    'Conversations with the website assistant are deleted 90 days after the last message. An application that you send through it is kept with the other membership applications.',
  ] },
  { title: 'How we protect it', body: [
    'We use encrypted connections, password protection, limits on repeated login attempts, access based on role and security records. No website can be completely safe, so please use a strong password and keep your PIN and codes to yourself. BOZ will never ask you for your password, PIN or verification code by phone, SMS or email.',
    'If a security breach affects personal information, we will report it to the Data Protection Commissioner within 24 hours, as section 49 of the Data Protection Act requires. We will also tell the people affected when the breach may harm them.',
  ] },
  { title: 'Your rights', body: [
    'Under the Data Protection Act you have the right to:',
    [
      'know whether we hold information about you, and get a copy of it;',
      'have wrong or incomplete information corrected;',
      'have your information deleted when there is no good reason for us to keep it;',
      'object to how we use it, and stop its use for campaign messages at any time;',
      'ask us to limit its use while a question about it is being settled;',
      'receive your information in a form that you can give to someone else; and',
      'not be subject to an important decision made only by a computer.',
    ],
    'To use any of these rights, write to privacy@bozplans.org. It is free. We may ask you to prove who you are, so that we do not give your information to the wrong person. We aim to answer within 30 days.',
  ] },
  { title: 'Children', body: [
    'Membership, donations and the shop are for people aged 18 or older. We do not knowingly collect information from children without the consent of a parent or guardian, as section 17 of the Data Protection Act requires. If you think a child has given us information, write to privacy@bozplans.org and we will delete it.',
  ] },
  { title: 'Cookies and storage on your device', body: [
    'We do not use advertising or tracking cookies. The website keeps a few small items on your device so that it works properly, for example to keep you signed in, to remember that you closed a notice, or to keep a conversation with the assistant open. You can delete them in your browser settings at any time, but you may then have to sign in again.',
    'We count how often each page is opened. We store only the page and the day, nothing about who opened it.',
    'Payment windows and videos from other companies, such as Flutterwave and YouTube, may use their own cookies under their own policies. The full list, and a button to delete what is saved, are in /cookies.',
  ] },
  { title: 'Complaints, regulator and courts', body: [
    'If you are unhappy with how we handle your information, please write to privacy@bozplans.org first, so that we can try to put it right.',
    'You may complain to the Office of the Data Protection Commissioner of Zambia at any time. A person who disagrees with a decision of the Commissioner may appeal to the High Court within 30 days of that decision. If you suffer loss because the Act was broken, you may also ask a court for compensation.',
    'This policy is governed by the laws of the Republic of Zambia.',
  ] },
  { title: 'Changes to this policy', body: [
    'We will update this page when our practices or the law change, and we will show the new date at the top. If a change is important, we will also try to tell account holders directly. We will not use information you have already given us for a new purpose without a legal reason or your consent.',
  ] },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      path="/privacy"
      title="PRIVACY POLICY"
      updated="31 December 2026"
      summary={[
        'We collect only what we need for membership, elections work, donations, orders and messages.',
        'Belonging to a party is sensitive information. We do not sell it, and we do not publish a list of our members.',
        'Some information is kept on servers outside Zambia.',
        'You can ask to see, correct or delete your information at privacy@bozplans.org.',
        'You can complain to the Data Protection Commissioner of Zambia.',
      ]}
      sections={SECTIONS}
    />
  );
}
