import axios from 'axios';
import config from './config';

const SENT_LOG = 'Teams notification → SENT';
const FAILED_LOG = 'Teams notification → FAILED';

const buildAdaptiveCardPayload = (title: string, message: string) => {
  const lines = message
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const [headline, ...detailLines] = lines;

  let openUrl: string | null = null;

  const factItems = detailLines
    .map((line) => {
      const [label, ...rest] = line.split(':');
      if (!rest.length) return null;
      const trimmedLabel = label.trim();
      const value = rest.join(':').trim() || 'N/A';
      if (trimmedLabel.toLowerCase() === 'view in qms') {
        openUrl = value;
        return null;
      }
      return {
        title: trimmedLabel,
        value
      };
    })
    .filter((fact): fact is { title: string; value: string } => Boolean(fact?.title));

  const body: Record<string, any>[] = [
    {
      type: 'TextBlock',
      size: 'Large',
      weight: 'Bolder',
      text: title,
      wrap: true
    }
  ];

  if (headline) {
    body.push({
      type: 'TextBlock',
      text: headline,
      wrap: true
    });
  }

  if (factItems.length) {
    body.push({
      type: 'FactSet',
      facts: factItems
    });
  } else if (!headline && lines.length) {
    // If no headline parsed but message exists, include raw text.
    body.push({
      type: 'TextBlock',
      text: lines.join('\n'),
      wrap: true
    });
  }

  if (openUrl) {
    body.push({
      type: 'ActionSet',
      actions: [
        {
          type: 'Action.OpenUrl',
          title: 'View in QMS',
          url: openUrl
        }
      ]
    });
  }

  const adaptiveCard = {
    $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
    type: 'AdaptiveCard',
    version: '1.4',
    body
  };

  const payload = {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        content: adaptiveCard
      }
    ]
  };
  return payload;
};

type TeamsNotificationOptions = {
  webhookUrl?: string;
};

export async function sendTeamsNotification(
  title: string,
  message: string,
  options: TeamsNotificationOptions = {}
): Promise<void> {
  const webhookUrl =
    options.webhookUrl ||
    process.env.TEAMS_WEBHOOK_URL ||
    config.integrations.teamsWebhookUrl ||
    '';

  if (!webhookUrl) {
    return;
  }

  try {
    await axios.post(webhookUrl, buildAdaptiveCardPayload(title, message));
    console.log(SENT_LOG, { title });
  } catch (error) {
    console.error(FAILED_LOG, error);
    throw error;
  }
}
