import { ComplaintModel } from '../../../../models/complaintModel';
import { buildEmbedding } from '../../../../utils/embeddingService';

type ComplaintDoc = {
  _id: unknown;
  complaint_number?: string;
  product_details?: {
    serial_number?: string;
  };
  issue_details?: {
    description?: string;
    replication_steps?: string;
  };
  customer_actions?: {
    troubleshooting_description?: string;
  };
  customer_communication?: {
    summary?: string;
  };
  closure?: {
    final_disposition?: string;
  };
  investigation?: {
    root_cause?: {
      description?: string;
      identified?: string;
    };
    capa?: {
      number?: string;
      initiated?: boolean;
    };
  };
};

const SERIAL_PATTERNS: RegExp[] = [
  /\bP\d{5,}\b/i,
  /\bKMT-\d{4}-\d{3,}\b/i,
  /\bpatch[-\s]?id[:\s]?([A-Za-z0-9-]+)\b/i,
  /\bMRN[:\s]?([A-Za-z0-9-]+)\b/i,
  /\bCAPA[-\s:]?([A-Za-z0-9-]+)\b/i,
  /\bcomplaint[-\s:]?([A-Za-z0-9-]+)\b/i,
  /\bSN[:\s]?([A-Za-z0-9-]+)\b/i,
];

type SimilarIssue = {
  issue: string;
  resolution?: string;
  rootCause?: string;
  capa?: string;
  score: number;
};

type SerialMatch = {
  kit?: string;
  complaints: Array<{
    id: string;
    complaintNumber: string;
    issue: string;
    resolution?: string;
    capa?: string;
    rootCause?: string;
  }>;
  lastResolution?: string;
  lastCAPA?: string;
};

const cleanText = (text: string) => text.replace(/\s+/g, ' ').trim();

const extractSerials = (text: string) => {
  const lower = text || '';
  const found = new Set<string>();
  SERIAL_PATTERNS.forEach((pattern) => {
    const match = lower.match(pattern);
    if (match?.[1]) {
      found.add(match[1]);
    } else if (match?.[0]) {
      found.add(match[0]);
    }
  });
  return Array.from(found);
};

const buildResolution = (doc: any) =>
  doc?.customer_communication?.summary ||
  doc?.customer_actions?.troubleshooting_description ||
  doc?.closure?.final_disposition ||
  doc?.issue_details?.replication_steps ||
  '';

const buildRootCause = (doc: any) =>
  doc?.investigation?.root_cause?.description ||
  doc?.investigation?.root_cause?.identified ||
  '';

const buildCapa = (doc: any) =>
  doc?.investigation?.capa?.number
    ? doc?.investigation?.capa?.number
    : doc?.investigation?.capa?.initiated
      ? 'CAPA initiated'
      : '';

export const findSerialContext = async (text: string): Promise<SerialMatch | null> => {
  const serials = extractSerials(text);
  if (!serials.length) return null;

  const complaints = await ComplaintModel.find(
    {
      $or: [
        { 'product_details.serial_number': { $in: serials } },
        { complaint_number: { $in: serials } },
        { 'investigation.capa.number': { $in: serials } },
      ],
    },
    {
      complaint_number: 1,
      product_details: 1,
      issue_details: 1,
      customer_actions: 1,
      customer_communication: 1,
      closure: 1,
      investigation: 1,
    },
  )
    .sort({ created_on: -1 })
    .limit(3)
    .lean<ComplaintDoc[]>();

  if (!complaints.length) return null;

  const mapped = complaints.map((item) => ({
    id: String(item._id),
    complaintNumber: String(item.complaint_number ?? ''),
    issue: item.issue_details?.description ?? '',
    resolution: buildResolution(item) || undefined,
    capa: buildCapa(item) || undefined,
    rootCause: buildRootCause(item) || undefined,
  }));

  const lastResolution = mapped.find((m) => m.resolution)?.resolution;
  const lastCAPA = mapped.find((m) => m.capa)?.capa;
  const kit = complaints[0].product_details?.serial_number || serials[0];

  return {
    kit,
    complaints: mapped,
    lastResolution: lastResolution || undefined,
    lastCAPA: lastCAPA || undefined,
  };
};

export const findSimilarIssues = async (text: string): Promise<SimilarIssue[]> => {
  const vector = await buildEmbedding(text);
  if (!vector.length) return [];

  try {
    const results = await ComplaintModel.aggregate([
      {
        $vectorSearch: {
          index: 'complaint_issue_vector_index',
          path: 'issueVector',
          queryVector: vector,
          numCandidates: 20,
          limit: 5,
        },
      },
      {
        $project: {
          issue: '$issue_details.description',
          resolution: {
            $ifNull: [
              '$customer_communication.summary',
              {
                $ifNull: ['$customer_actions.troubleshooting_description', '$closure.final_disposition'],
              },
            ],
          },
          rootCause: '$investigation.root_cause.description',
          capa: '$investigation.capa.number',
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ]);

    return (results ?? []).map((item: any) => ({
      issue: item.issue ?? '',
      resolution: item.resolution ?? undefined,
      rootCause: item.rootCause ?? undefined,
      capa: item.capa ?? undefined,
      score: typeof item.score === 'number' ? item.score : 0,
    }));
  } catch (error) {
    return [];
  }
};

export const buildRecommendations = (issues: SimilarIssue[]): string[] => {
  const recommendations: string[] = [];

  issues.forEach((item) => {
    if (item.score >= 0.85 && item.resolution) {
      recommendations.push(`Apply previous resolution: ${item.resolution}`);
    }
    if (item.score >= 0.85 && item.capa) {
      recommendations.push(`Reference CAPA: ${item.capa}`);
    }
  });

  const midIssues = issues.filter((item) => item.score >= 0.6 && item.score < 0.85);
  if (midIssues.length) {
    recommendations.push('Review device logs and re-seat connectors.');
    recommendations.push('Perform firmware update and re-run functional test.');
  }

  return Array.from(new Set(recommendations)).slice(0, 5);
};

export const buildContextSuggestions = async (rawText: string) => {
  const cleaned = cleanText(rawText);
  if (!cleaned || cleaned.length < 5) {
    return { serialMatch: null, similarIssues: [], recommendedActions: [] };
  }

  const [serialMatch, similarIssues] = await Promise.all([
    findSerialContext(cleaned),
    findSimilarIssues(cleaned),
  ]);

  const recommendedActions = buildRecommendations(similarIssues);

  return {
    serialMatch,
    similarIssues,
    recommendedActions,
  };
};
