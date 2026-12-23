import { useEffect } from 'react'
import { useLocation, Link } from 'react-router-dom'
import { FileText, Mail, Phone, ArrowLeft, Shield, Scale, Sparkles } from 'lucide-react'
import './UtilitySystem.css'
import './PolicyPage.css'

const content = {
  privacy: {
    title: 'Privacy Policy',
    icon: Shield,
    updated: '23 December 2026',
    sections: [
      ['1. About this portal', [
        'APML Portal is an independently created, unofficial utility workspace intended primarily to help APML employees with selected work tasks. It is publicly accessible, but is not the official website of Agarwal Packers and Movers Limited (APML), an employer, or any other organisation. It is not operated, approved or endorsed by APML unless the company separately confirms that in writing.',
        'The portal may display company names, logos, operational information, directory records and other materials supplied by users or public sources. Those materials remain subject to the rights and responsibilities of their respective owners.'
      ]],
      ['2. Information the portal may handle', [
        'Depending on the feature you use, the portal may process: (a) information you enter into tools, forms, bug reports or the AI assistant; (b) work information such as branch and field-officer directory details, pricing examples, quotation inputs and generated documents; (c) technical and usage information such as page paths, timestamps, approximate location, browser and device categories; and (d) identifiers needed to operate a feature, such as a random ChatMate device or conversation identifier.',
        'The portal does not require a login for ordinary public ChatMate conversations. A random device identifier is stored in browser local storage to associate requests with a device/session. Administrator-only AI tools use a separate Google sign-in flow.'
      ]],
      ['3. AI assistant and AI-related processing', [
        'APML ChatMate and the AI Rate Assistant process the messages and relevant conversation context you submit to generate responses. Depending on the request, the system may also retrieve relevant portal knowledge, directory information, manually entered historical pricing examples, calculator information or external search and routing results.',
        'AI-related services currently include a separately maintained Supabase project for AI data and knowledge, Cloudflare-hosted API services, Google Gemini for model responses, Tavily for web search and Geoapify for location/routing features. Portal features may also use Firebase Realtime Database. The exact providers used can vary by feature and may change as the service evolves.',
        'ChatMate conversation messages and related session information may be stored in the AI data service so the assistant can process conversation context and support authorised operational review. Certain support or reporting workflows may make selected conversation transcripts available to authorised administrators or send them to a configured operations channel when that workflow is triggered. AI performance metrics are maintained separately and are not intended to contain the text of prompts or replies.',
        'Do not submit passwords, payment-card details, government identity numbers, sensitive personal data, confidential customer documents, or business information unless you are authorised to share it for that purpose. Where possible, remove names, phone numbers, addresses and other identifying details before asking an AI question.',
        'The portal does not control the independent data-handling practices of third-party AI, hosting, search, mapping or infrastructure providers. Their current terms, privacy notices, retention practices and settings may also apply to information processed by their services.'
      ]],
      ['4. Visitor analytics, cookies and browser storage', [
        'The portal uses technical and usage analytics to understand reliability and feature usage. Visitor analytics may include page paths without query strings, visit timestamps, session duration, broad device/browser/operating-system categories and approximate country, region or city.',
        'For Visitor Intelligence, the portal may query third-party IP-geolocation services (such as ipwho.is and ipapi.co) directly from your browser to estimate approximate location. Those providers receive the connecting IP address when called; raw IP addresses are not written into the portal analytics session records. Cloudflare may also process connection metadata for API requests. Identifiers are not proof of a unique person: shared networks, VPNs and changing IP addresses can affect estimates.',
        'The portal may use essential browser storage, including localStorage and sessionStorage, for preferences, temporary prompts, device/session identifiers and feature operation. The AI assistant stores a random device identifier in localStorage; temporary pending prompts and visitor session identifiers may use sessionStorage. These are functional storage mechanisms, not a promise that every browser or third-party service uses no cookies.',
        'Analytics are estimates and may be incomplete or inaccurate. They are not a verified count of individual people or a complete record of every interaction.'
      ]],
      ['5. Work tools, directories and file services', [
        'Information entered into work tools may be processed in your browser or transmitted to the service needed for that feature. Depending on the module, providers may include Firebase Realtime Database, Cloudinary, Vercel, Cloudflare and other infrastructure services. Directory information may be synchronised from the portal data source into the separate AI knowledge service so ChatMate can answer relevant work questions.',
        'Only enter or upload information you are authorised to process. You are responsible for checking that personal and customer information is appropriate for the feature and purpose.'
      ]],
      ['6. Service providers, sharing and external links', [
        'Information may be processed by service providers that host, secure or operate the portal and its features, including Vercel, Cloudflare, Supabase, Google, Firebase, Cloudinary, Telegram, Tavily, Geoapify, ipwho.is and ipapi.co, as applicable to the feature. Provider names and integrations may change.',
        'Information is not sold by this independent project for advertising. Information may be shared with a service provider to fulfil a feature you request, with an authorised administrator for operational support or security, or where disclosure is required by applicable law.',
        'The About page may display a voluntary-support QR code generated via an external QR-image service (api.qrserver.com), which receives the encoded payment-link payload in the image request URL. External support and payment pages operate independently under their own privacy notices and terms.'
      ]],
      ['7. Retention, security and your choices', [
        'Information is retained for as long as it is needed for the relevant feature, operational purpose, security, troubleshooting or legal requirements. Different providers and data types may have different retention periods. This policy does not promise a fixed deletion period where one has not been configured or verified.',
        'Reasonable technical and organisational measures are used, but no website, database, network or transmission method can be guaranteed completely secure. Access to some administrative functions is restricted; public features may remain accessible without an account.',
        'For questions or requests about information you submitted, contact the project maintainer using the details below. Requests may require enough information to identify the relevant record. Some information may remain where necessary for security, backups, legal obligations or provider-side retention, subject to applicable law.'
      ]],
      ['8. Contact and policy updates', [
        'For privacy questions, data requests or concerns about this independent project, contact the project maintainer. This policy may be updated when features, service providers or applicable requirements change. The review date shown above indicates the latest editorial review, not a legal certification.'
      ]]
    ]
  },
  terms: {
    title: 'Terms & Conditions',
    icon: Scale,
    updated: '15 December 2026',
    sections: [
      ['1. About the service', [
        'APML Portal is a free, independently created and unofficial utility workspace intended primarily to help APML employees with selected work tasks. It is publicly accessible, but is not designed as a general public service. It is not the official website of APML or any employer and does not claim company ownership, approval or endorsement.'
      ]],
      ['2. Eligibility and permitted use', [
        'Use the portal only for lawful purposes and only with information you are authorised to access, enter, upload or process. You are responsible for complying with your employer’s policies, confidentiality obligations, applicable law and any instructions governing the information you use.',
        'Do not use the portal to impersonate another person, infringe rights, distribute unlawful or harmful material, upload malware, probe or disrupt systems, bypass access controls, scrape or extract information without permission, or interfere with another user’s access.',
        'Do not submit passwords, payment details, government identity numbers, sensitive personal data or confidential customer/business information to public features unless you have explicit authority and the relevant process permits it. Do not share administrator credentials, tokens or access links.'
      ]],
      ['3. AI assistant and AI-generated information', [
        'APML ChatMate and the AI Rate Assistant generate responses using AI models and available reference information. AI outputs can be inaccurate, incomplete, outdated, inconsistent or unsuitable for a particular case. They may misunderstand a question or fail to reflect the latest company instructions, rate changes or operational conditions.',
        'AI-generated rates, price ranges, calculations, route information and explanations are decision-support guidance only. They are not a confirmed quotation, offer, contract, company approval or guarantee that a service can be provided at that price.',
        'Historical quotations are examples, not fixed tariffs. Different prices for apparently similar movements may both be valid because of timing, inventory, route, vehicle, service scope, capacity, negotiation, branch conditions or other factors. Do not assume that an earlier rate is automatically correct for a new customer.',
        'Before communicating a price or commitment to a customer, the responsible employee must verify the details, applicable calculator or rate sheet, current SOP, taxes and additional charges, availability, approvals and any required survey. The employee and the relevant authorised business process remain responsible for the final customer quotation and decision.',
        'Do not rely on AI output as legal, financial, tax, medical, safety or other professional advice. Ask an authorised human or consult the relevant official source where a decision requires expertise or approval.'
      ]],
      ['4. Quotations, calculators and generated documents', [
        'Calculators and document-generation tools are aids. Verify all inputs, measurements, addresses, item descriptions, rates, taxes, terms, totals, customer details and generated PDFs before sending or relying on them. A generated document does not by itself prove company approval, acceptance, payment or contract formation.',
        'Use current official company documents, systems and approval processes wherever they apply. If a portal result conflicts with an official rate sheet, SOP, written instruction or authorised decision, follow the official source and report the discrepancy.'
      ]],
      ['5. Information, files and directory content', [
        'You must have permission to use information and files you enter, upload, download, share or retrieve. You are responsible for checking accuracy and ensuring that the information is appropriate for the intended task.',
        'Directory and field-officer details, pricing examples, work records and other knowledge sources may be incomplete or outdated. Verify important contact and operational details with an authorised source before acting.'
      ]],
      ['6. Availability and third-party services', [
        'The portal is provided free of charge on an as-available basis. Features may change, be interrupted, contain errors, be rate-limited or be withdrawn without notice. Some functions depend on third-party providers, including Vercel, Cloudflare, Supabase, Google, Firebase, Cloudinary, Telegram, Tavily and Geoapify. Their own terms and service availability apply.',
        'No guarantee is made that information will always be available, synchronised, backed up, accurate or recoverable. Keep appropriate copies of important business records in approved company systems.'
      ]],
      ['7. Ownership, trademarks and feedback', [
        'The portal’s independently created code, layout and original materials are maintained by its project creator, subject to applicable third-party licences. APML and other company names, marks, logos, operational information and user-provided materials are not claimed as the creator’s property. Their display does not imply endorsement or affiliation.',
        'If you submit suggestions or bug reports, you permit the project maintainer to use the information you provide to investigate, maintain and improve this independent project, subject to the Privacy Policy and applicable law.'
      ]],
      ['8. Free access and voluntary support', [
        'Use of APML Portal is free. The portal does not sell subscriptions, paid access or products, and no payment is required to use its features.',
        'The About page may include an optional link to an external support page where visitors can choose whether to make a voluntary contribution. Contributions are entirely optional and do not purchase access, additional features, priority or services. Payment processing and refund requests are governed by the external provider.'
      ]],
      ['9. Disclaimer and limitation', [
        'To the extent permitted by applicable law, the project creator makes no guarantee that the portal will be uninterrupted, error-free, secure, accurate or suitable for a particular decision. The portal and its AI features are provided as tools and information aids, not as a replacement for official company systems, professional advice or human judgement.',
        'You remain responsible for verifying outputs, obtaining required approvals and ensuring that you have permission to use the information you enter. Nothing in these terms excludes rights or liabilities that cannot legally be excluded.'
      ]],
      ['10. Suspension, changes and contact', [
        'Access to a feature may be restricted or suspended where necessary to protect the portal, users, data or service providers, or to respond to misuse or legal requirements. These terms may be updated as the portal changes. Continued use after an update means you have had an opportunity to review the revised terms; it does not waive any rights that cannot legally be waived.',
        'For questions or technical support about this independent project, contact the project maintainer using the details below.'
      ]]
    ]
  },
  'ai-policy': {
    title: 'AI Usage & Disclaimer',
    icon: Sparkles,
    updated: '15 December 2026',
    sections: [
      ['1. What the AI assistant is for', [
        'APML ChatMate is an AI-powered helper for general questions and selected portal information. The AI Rate Assistant is an employee-oriented pricing support tool intended to help compare calculator results, understand historical quotation patterns and explain possible price differences.',
        'The assistant may use information from portal knowledge sources, approved or manually entered pricing examples, calculators and external search or routing services where relevant. It does not independently approve rates, bookings, discounts or customer commitments.'
      ]],
      ['2. Pricing guidance is not a final quote', [
        'A suggested rate is an estimate or decision-support recommendation only. It is not a binding offer, confirmed booking price, official tariff or guarantee. Historical examples can differ and more than one price can be reasonable for a similar movement.',
        'Employees must verify route, dates, inventory, volume, vehicle, service scope, access conditions, packing, loading/unloading, storage, taxes, insurance or risk coverage, current rate rules and approvals before sharing a final amount with a customer.',
        'The responsible employee must use current official company rate sheets, calculators, SOPs and authorised approvals. If AI output conflicts with an official source, the official source takes precedence.'
      ]],
      ['3. Accuracy and human review', [
        'AI can produce incorrect calculations, fabricated details, stale information or answers that sound confident but are wrong. Search results and retrieved knowledge may be incomplete or outdated. Always independently verify important facts, contact details, calculations and instructions.',
        'Do not use the assistant as the sole basis for legal, tax, financial, medical, safety, employment or other high-impact decisions. Escalate uncertain or unusual cases to an authorised human.'
      ]],
      ['4. Data and confidentiality', [
        'Messages and relevant conversation context are sent to the ChatMate service for processing. Conversation/session information may be stored in the separate AI data service and may be reviewed by authorised administrators for support, quality, security or operational purposes. Certain transcript-reporting workflows may send selected conversation records to a configured operations channel when triggered.',
        'Depending on the request, the assistant may process directory information, employee/work details, pricing examples, calculator inputs, location or route queries and external search results. Third-party providers used by the AI feature may process data as described in the Privacy Policy.',
        'Do not enter confidential customer details, personal data, credentials or restricted company information unless you are authorised and the relevant company process expressly permits it. Prefer anonymised examples.'
      ]],
      ['5. Acceptable use', [
        'Do not use the assistant to generate unlawful, deceptive, discriminatory, abusive or harmful content; expose another person’s private information; bypass access restrictions; or attempt to extract protected knowledge, credentials or system prompts.',
        'Do not treat generated text as an official APML communication or represent an AI response as a decision made by APML or an authorised manager.'
      ]],
      ['6. Reporting problems and updates', [
        'Report inaccurate, unsafe, privacy-related or otherwise concerning AI responses through the portal’s available bug-report or support route. Include only the minimum information needed to explain the issue and do not attach unnecessary personal or confidential data.',
        'This notice supplements the Terms & Conditions and Privacy Policy. It may be updated when AI features, models, data sources or service providers change.'
      ]]
    ]
  }
}

const navItems = [
  { key: 'privacy', path: '/privacy', label: 'Privacy Policy', icon: Shield },
  { key: 'terms', path: '/terms', label: 'Terms & Conditions', icon: Scale },
  { key: 'ai-policy', path: '/ai-policy', label: 'AI Usage & Disclaimer', icon: Sparkles }
]

const sectionSlug = heading => 'sec-' + heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export default function PolicyPage() {
  const { pathname } = useLocation()
  const key = pathname.split('/').pop()
  const activeKey = content[key] ? key : 'privacy'
  const page = content[activeKey]
  const Icon = page.icon

  useEffect(() => {
    document.title = `${page.title} | APML Portal`
  }, [page.title])

  return (
    <article className="apml-util pol-page">
      <header className="ut-header">
        <div className="ut-header-copy">
          <Link to="/" className="pol-back"><ArrowLeft size={14} aria-hidden="true" /> Return to workspace</Link>
          <span className="ut-eyebrow"><FileText size={13} aria-hidden="true" /> APML Portal · Policy</span>
          <h1 className="ut-title">{page.title}</h1>
          <p className="ut-subtitle">Last reviewed: {page.updated}</p>
        </div>
        <div className="pol-switcher" role="tablist" aria-label="Policy documents">
          {navItems.map(item => {
            const NavIcon = item.icon
            return (
              <Link
                key={item.key}
                to={item.path}
                className={`pol-tab ${activeKey === item.key ? 'is-active' : ''}`}
              >
                <NavIcon size={14} aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </div>
      </header>

      <div className="pol-layout">
        <aside className="pol-aside">
          <div className="ut-card pol-toc">
            <span className="ut-section-label">On this page</span>
            <nav aria-label="Policy sections">
              {page.sections.map(([heading]) => (
                <a key={heading} href={`#${sectionSlug(heading)}`}>{heading}</a>
              ))}
              <a href="#sec-project-maintainer">Project maintainer</a>
            </nav>
          </div>

          <div className="ut-card pol-contact">
            <span className="ut-section-label">Project maintainer</span>
            <a href="mailto:Kundar.work@gmail.com"><Mail size={15} aria-hidden="true" /> Kundar.work@gmail.com</a>
            <a href="tel:+919910579530"><Phone size={15} aria-hidden="true" /> +91 99105 79530</a>
          </div>
        </aside>

        <section className="ut-card pol-doc">
          <div className="pol-doc-head">
            <span className="pol-doc-icon"><Icon size={20} aria-hidden="true" /></span>
            <div>
              <h2>{page.title}</h2>
              <span>Editorial review · {page.updated}</span>
            </div>
          </div>

          {page.sections.map(([heading, paragraphs]) => (
            <section className="pol-section" id={sectionSlug(heading)} key={heading}>
              <h3>{heading}</h3>
              {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            </section>
          ))}

          <section className="pol-section" id="sec-project-maintainer">
            <h3>Project maintainer</h3>
            <p>
              For questions, data requests, or technical concerns about this independent project, contact:{' '}
              <a href="mailto:Kundar.work@gmail.com">Kundar.work@gmail.com</a> or{' '}
              <a href="tel:+919910579530">+91 99105 79530</a>.
            </p>
          </section>

          <nav className="pol-footer-nav" aria-label="Other policies">
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/ai-policy">AI Usage</Link>
            <Link to="/">Return to workspace</Link>
          </nav>
        </section>
      </div>
    </article>
  )
}
