import { industries } from "./industries.ts";
export const examples = [
  [
    "Restaurant",
    "I need a modern website for my restaurant. Customers should be able to book tables and receive confirmation. Include a food gallery and contact form. No online payments for now. My budget is ₹25,000 and I need it completed quickly.",
  ],
  [
    "Workshop",
    "Build a workshop website. Add registration. Visitors should get confirmation. No login. Add login. Budget ₹18,000.",
  ],
  [
    "Catalogue",
    "Design a catalogue for our furniture store. Include product filters. Add checkout if approved. No card payments.",
  ],
];
export const scenarios: Record<string, string[][]> = {
  channel: [
    [
      "On the page",
      "After submission, the visitor sees a success message.",
      "Handle the success state and prevent false confirmations on error.",
    ],
    [
      "Email receipt",
      "The visitor receives a record they can keep.",
      "Collect the address, send a receipt and test failed deliveries.",
    ],
  ],
  booking: [
    [
      "Request a table",
      "Staff review requests and contact customers.",
      "Collect a party size and time, then route the request to staff.",
    ],
    [
      "Reserve instantly",
      "Available tables are booked while the guest waits.",
      "Track capacity, prevent double bookings and handle cancellations.",
    ],
  ],
  destination: [
    [
      "Inbox",
      "Staff get a message for each submission.",
      "Route submissions to an approved address and test failed delivery.",
    ],
    [
      "Shared queue",
      "Staff can assign and track each submission.",
      "Add protected storage, staff access and a status history.",
    ],
  ],
  pages: [
    [
      "Single page",
      "Visitors scroll between sections.",
      "Build one route with section links and one search listing.",
    ],
    [
      "Multiple pages",
      "Visitors can share a separate link to each service.",
      "Create individual routes, titles and a navigation structure.",
    ],
  ],
  content: [
    [
      "Client supplies copy",
      "The team receives approved assets.",
      "Agree on formats and dates, then check assets before publishing.",
    ],
    [
      "Team produces copy",
      "The client reviews a draft before launch.",
      "Schedule interviews, writing and a revision round.",
    ],
  ],
  style: [
    [
      "Existing identity",
      "The site matches the current brand.",
      "Audit the brand guide and reuse its typography and colours.",
    ],
    [
      "New direction",
      "The client chooses a new visual language.",
      "Develop directions and agree on a design review before implementation.",
    ],
  ],
};
scenarios.deposit = [
  [
    "In person",
    "Guests reserve online and pay on arrival.",
    "Keep checkout excluded. State the policy on the booking page.",
  ],
  [
    "Online",
    "Guests pay before the booking is secured.",
    "Review the previous exclusion and agree on refunds, payment handling and schedule.",
  ],
];

for (const item of industries) {
  scenarios["field-" + item.name] = item.options.map((option, i) => [
    option,
    i
      ? "Review any additional effort and dependencies with the client."
      : "Start with the smaller handoff and agree on its boundaries.",
    item.check,
  ]);
}
