export interface ProposalService {
  id: string;
  title: string;
  category: string;
  summary: string;
  headline: string;
  deliverables: string[];
  outcomes: string[];
  differentiator: string;
}

export const PROPOSAL_SERVICES: ProposalService[] = [
  {
    id: "ai-software",
    title: "AI & Software Development",
    category: "Intelligent systems",
    summary: "Production-grade software, AI applications and automation built around real business workflows.",
    headline: "Put intelligence directly inside the work your team does every day.",
    deliverables: [
      "Discovery and solution architecture",
      "AI applications, agents and custom software",
      "Web, mobile, backend and cloud delivery",
      "Business automation and systems integration",
      "Testing, deployment and handover documentation",
    ],
    outcomes: [
      "Faster turnaround on repetitive work",
      "Better decisions from connected data",
      "Software that fits the way your organisation actually operates",
    ],
    differentiator: "We design for adoption first, then engineer for scale — so the solution is used, not merely delivered.",
  },
  {
    id: "embedded-iot",
    title: "Embedded Systems & IoT",
    category: "Connected hardware",
    summary: "Sensors, embedded intelligence and connected devices that turn physical conditions into usable data.",
    headline: "Make your physical environment measurable, visible and actionable.",
    deliverables: [
      "Embedded firmware and device prototypes",
      "Sensor integration and telemetry pipelines",
      "ESP32, Arduino and custom electronics work",
      "Device dashboards and alerting",
      "Field-ready prototypes and test reports",
    ],
    outcomes: [
      "Live visibility across sites and equipment",
      "Earlier detection of faults and change",
      "A practical path from prototype to deployment",
    ],
    differentiator: "We connect hardware, data and user experience in one delivery loop instead of handing over disconnected parts.",
  },
  {
    id: "robotics-autonomous",
    title: "Robotics & Autonomous Systems",
    category: "Autonomous engineering",
    summary: "Robotic platforms, drones and intelligent control systems engineered to perceive, decide and act.",
    headline: "Move from manual operation to guided, repeatable autonomous capability.",
    deliverables: [
      "Robotics and autonomy prototypes",
      "Drone and remote-monitoring systems",
      "Intelligent control and sensing",
      "Simulation, testing and safety reviews",
      "Operator-facing control interfaces",
    ],
    outcomes: [
      "Reduced manual intervention",
      "Safer and more consistent operations",
      "A clear route from concept to field trial",
    ],
    differentiator: "We treat autonomy as an operational system, not a demo — reliability, controls and people stay in the loop.",
  },
  {
    id: "cybersecurity",
    title: "Cybersecurity",
    category: "Security engineering",
    summary: "Practical security assessments, monitoring, training and hardening for software, networks and devices.",
    headline: "Protect the systems your organisation depends on without slowing the work down.",
    deliverables: [
      "Security posture reviews and risk notes",
      "Network, application and IoT security work",
      "Monitoring and alerting guidance",
      "Team training and practical playbooks",
      "Remediation planning and verification",
    ],
    outcomes: [
      "Clearer visibility of real exposure",
      "Stronger day-to-day security habits",
      "Priority fixes your team can actually execute",
    ],
    differentiator: "We translate security findings into plain-language actions, ranked by business impact.",
  },
  {
    id: "industrial-automation",
    title: "Industrial Automation",
    category: "Operations",
    summary: "Automated monitoring, intelligent control and predictive maintenance for industrial environments.",
    headline: "Give operations teams live control, cleaner data and fewer blind spots.",
    deliverables: [
      "Monitoring and control systems",
      "Industrial IoT and sensor integration",
      "Predictive maintenance workflows",
      "Dashboards, alerts and reporting",
      "Pilot deployment and operator training",
    ],
    outcomes: [
      "Less unplanned downtime",
      "Faster response to changing conditions",
      "Decisions grounded in live operational data",
    ],
    differentiator: "We design around existing plant realities, so automation strengthens the workflow instead of disrupting it.",
  },
  {
    id: "agricultural-technology",
    title: "Agricultural Technology",
    category: "Smart agriculture",
    summary: "Data-driven tools for soil, irrigation, monitoring and farm decisions.",
    headline: "Turn field conditions into timely decisions that support better yields.",
    deliverables: [
      "Smart farming and monitoring systems",
      "Soil, irrigation and environmental sensing",
      "Agricultural automation prototypes",
      "Farmer-facing dashboards and alerts",
      "Pilot design and field evaluation",
    ],
    outcomes: [
      "Better timing for irrigation and intervention",
      "Clearer view of crop and soil conditions",
      "Practical technology that works in local conditions",
    ],
    differentiator: "We build for the realities of the field — connectivity, cost, usability and maintenance all shape the design.",
  },
  {
    id: "climate-environment",
    title: "Climate & Environmental Intelligence",
    category: "Environmental data",
    summary: "Climate modelling, Earth observation, geospatial analytics and resilience planning.",
    headline: "Convert complex environmental data into decisions you can defend.",
    deliverables: [
      "Climate and hazard modelling",
      "Earth observation and geospatial analysis",
      "Digital twins and scenario simulation",
      "Environmental monitoring dashboards",
      "Water, carbon and resilience analytics",
    ],
    outcomes: [
      "Stronger evidence for planning and adaptation",
      "Earlier warning for climate-related risk",
      "Clear communication of complex scenarios",
    ],
    differentiator: "We combine rigorous analysis with decision-ready presentation, so insight reaches the people who act on it.",
  },
  {
    id: "education-technology",
    title: "Education Technology",
    category: "Learning systems",
    summary: "Digital campuses, learning platforms and academic systems for modern institutions.",
    headline: "Create a connected learning environment that works for students and staff.",
    deliverables: [
      "University and academic management systems",
      "Learning platforms and AI tutoring support",
      "Digital campus workflows",
      "Student and staff portals",
      "Integration, training and rollout support",
    ],
    outcomes: [
      "Simpler academic operations",
      "More consistent student experience",
      "Better visibility across learning and administration",
    ],
    differentiator: "We design around the semester, the classroom and the registrar's desk — not just the technology stack.",
  },
  {
    id: "technology-consulting",
    title: "Technology Consulting",
    category: "Strategy & architecture",
    summary: "Practical digital transformation, AI strategy, architecture and product guidance.",
    headline: "Turn a technology ambition into a clear, staged and deliverable plan.",
    deliverables: [
      "Digital transformation roadmaps",
      "AI and data strategy",
      "Technology architecture reviews",
      "Product discovery and delivery planning",
      "Innovation workshops and decision briefs",
    ],
    outcomes: [
      "Clear priorities and sequenced delivery",
      "Fewer costly false starts",
      "A shared plan that technical and leadership teams understand",
    ],
    differentiator: "We stay practical and opinionated: every recommendation is tied to a decision, an owner and a next step.",
  },
];

export const PROPOSAL_SERVICE_MAP = new Map(PROPOSAL_SERVICES.map((s) => [s.id, s]));

export function getProposalService(id: string): ProposalService | undefined {
  return PROPOSAL_SERVICE_MAP.get(id);
}
