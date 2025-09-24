// teamsNotifier.ts
import axios from 'axios'

const TEAMS_WEBHOOK_URL = process.env.TEAMS_WEBHOOK_URL as string

if (!TEAMS_WEBHOOK_URL) {
  throw new Error('TEAMS_WEBHOOK_URL is not set in environment variables')
}

/**
 * Send a plain-text message to the Teams channel.
 */
async function sendTeamsMessage(text: string) {
  try {
    await axios.post(TEAMS_WEBHOOK_URL, { text })
  } catch (err) {
    console.error('Failed to send Teams message:', err)
  }
}

/**
 * Notify when a new complaint is registered.
 */
export async function notifyNewComplaint(complaint: {
  complaintNumber: string
  customerName: string
  issue: string
}) {
  const msg = `🚨 *New Complaint Registered*\nComplaint No: ${complaint.complaintNumber}\nCustomer: ${complaint.customerName}\nIssue: ${complaint.issue}`
  await sendTeamsMessage(msg)
}

/**
 * Notify when a complaint is assigned to one or more users.
 */
export async function notifyComplaintAssignment(data: {
  complaintNumber: string
  component: string
  assignedUsers: { name: string; email: string }[]
}) {
  const users = data.assignedUsers
    .map((u) => `• ${u.name} (${u.email})`)
    .join('\n')

  const msg = `📌 *Complaint Assigned*\nComplaint No: ${data.complaintNumber}\nComponent: ${data.component}\nAssigned Users:\n${users}`
  await sendTeamsMessage(msg)
}
