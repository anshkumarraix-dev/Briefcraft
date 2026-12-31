// Local guidance, never a client commitment. Ask only if the related detail is missing.
export const industries = [
  {
    name: "Mobile app",
    match:
      /\b(?:mobile app|android|ios app|flutter|iphone app|delivery app)\b/i,
    answered: /\b(?:android|ios|iphone)\b/i,
    question:
      "Which platforms and device versions must the first release support?",
    check:
      "Complete the main flow on each agreed device and test interrupted connections.",
    options: ["One platform", "Two platforms"],
    example:
      "Build a delivery app for our bakery. Add order tracking. No online payments.",
  },
  {
    name: "Brand identity",
    match: /\b(?:brand identity|visual identity|branding|brand kit)\b/i,
    answered: /\b(?:svg|eps|vector|pdf|png)\b/i,
    question:
      "Which source files and print or screen formats should we deliver?",
    check:
      "Check the supplied files at small and large sizes, in colour and monochrome.",
    options: ["Screen assets", "Print and screen"],
    example:
      "Design a visual identity for our architecture studio. Include a logo and 3 posters. Budget ₹28,000.",
  },
  {
    name: "Video production",
    match:
      /\b(?:videos?|films?|reels?|animation|documentary|commercial shoot)\b/i,
    answered: /\b(?:seconds?|minutes?|\d+s)\b/i,
    question:
      "How long should each cut run, and what aspect ratios do you need?",
    check:
      "Watch every export end to end. Verify duration, framing, sound and captions against the approved cut.",
    options: ["Single master", "Platform edits"],
    example:
      "Produce a launch video for our headphones. Include subtitles. No voiceover. Deadline: 12 May.",
  },
  {
    name: "Interiors",
    match:
      /\b(?:interior design|renovation|renovate|floor plan|apartment|room layout)\b/i,
    answered: /\b(?:concept only|supervision|installation|execution)\b/i,
    question:
      "Does the handoff end with design drawings or include on-site execution?",
    check:
      "Match each room to the agreed measurements, materials and drawing list.",
    options: ["Drawings only", "Site coordination"],
    example:
      "Plan a renovation for our two-bedroom apartment. Include a floor plan. No structural work.",
  },
  {
    name: "Marketing",
    match:
      /\b(?:campaign|social media|digital marketing|ad creatives?|advertising)\b/i,
    answered: /\b(?:kpi|clicks|leads|impressions|conversion|reach)\b/i,
    question:
      "Which outcome will define success, and who supplies the measurement data?",
    check:
      "Check targeting, dates, links and reporting against the approved campaign plan.",
    options: ["Creative handoff", "Managed launch"],
    example:
      "Plan a social media campaign for a local gym. Deliver 8 posts. No paid ads.",
  },
  {
    name: "Photography",
    match:
      /\b(?:photography|photoshoot|photo shoot|wedding photos|portraits|product photos)\b/i,
    answered: /\b\d+\s+(?:edited\s+)?(?:images|photos|portraits|stills)\b/i,
    question:
      "How many edited photos should we deliver, and which usage rights are needed?",
    check:
      "Check the agreed image count, resolution, colour treatment and usage licence.",
    options: ["Edited selections", "Extended gallery"],
    example:
      "Organise wedding photography for a garden ceremony. Include a digital gallery. No prints.",
  },
  {
    name: "Software",
    match:
      /\b(?:inventory|software|crm|erp|stock control|dashboard|warehouse system)\b/i,
    answered: /\b(?:admin|operator|roles?|permissions?)\b/i,
    question: "Which roles may view, change and export records?",
    check:
      "Test allowed and denied actions for each role with a sample record.",
    options: ["One operator", "Role-based access"],
    example:
      "Develop inventory software for two warehouses. Add barcode search. Export stock reports.",
  },
  {
    name: "Events",
    match:
      /\b(?:festival|conference|event planning|concert|college fest|seminar)\b/i,
    answered: /\b\d+\s+(?:guests|people|attendees|seats)\b/i,
    question:
      "How many attendees should the venue and registration process accommodate?",
    check:
      "Confirm capacity, supplier responsibilities and the event-day schedule.",
    options: ["Planning only", "On-site management"],
    example:
      "Organize a college festival. Include stage coordination and registration. Budget ₹90,000.",
  },
  {
    name: "Content",
    match:
      /\b(?:youtube|content calendar|blog posts?|articles?|copywriting|newsletter)\b/i,
    answered: /\b(?:weekly|daily|monthly|per week|per month|every)\b/i,
    question: "How often should we publish, and who approves each piece?",
    check:
      "Check every item against its topic, approval, publication date and channel.",
    options: ["Content only", "Content and publishing"],
    example:
      "Manage a YouTube channel for our science club. Create a content calendar. No paid promotion.",
  },
  {
    name: "Web design",
    match:
      /\b(?:websites?|landing page|web site|booking page|online store|web app|e-commerce site)\b/i,
    answered: /\b(?:pages?|sections?|home|homepage)\b/i,
    question: "Which pages are required and what should visitors do on each?",
    check: "Check navigation, text and primary actions on mobile and desktop.",
    options: ["Single page", "Multi-page"],
    example:
      "Build a website for our bookshop. Add a contact form. We need confirmation. No checkout.",
  },
];
export function field(text: string) {
  return industries.find((x) => x.match.test(text));
}
