import applicationsApi from '../api/applicationsApi';
import toast from 'react-hot-toast';

const toCompactUtc = (date) =>
  date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

const buildEventMetadata = (interview, overrides = {}) => {
  const start = new Date(interview.scheduled_at);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const jobTitle = overrides.jobTitle || interview.job_title || 'Job Interview';
  const companyName = overrides.companyName || interview.company_name || 'JobCrest Employer';
  const modeLabel = (interview.mode || 'virtual').replace('_', ' ');

  const title = `Interview: ${jobTitle} at ${companyName}`;
  const location = interview.meeting_link || modeLabel;
  const detailsParts = [
    `Role: ${jobTitle} (${companyName})`,
    `Format: ${modeLabel}`,
  ];
  if (interview.meeting_link) {
    detailsParts.push(`Meeting Link: ${interview.meeting_link}`);
  }
  if (interview.interview_notes) {
    detailsParts.push(`Notes: ${interview.interview_notes}`);
  }

  return {
    start,
    end,
    title,
    location,
    details: detailsParts.join('\n'),
  };
};

export const getGoogleCalendarUrl = (interview, overrides = {}) => {
  const { start, end, title, location, details } = buildEventMetadata(interview, overrides);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toCompactUtc(start)}/${toCompactUtc(end)}`,
    details,
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

export const getOutlookCalendarUrl = (interview, overrides = {}) => {
  const { start, end, title, location, details } = buildEventMetadata(interview, overrides);
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: title,
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    body: details,
    location,
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
};

export const downloadInterviewIcsFile = async (interview) => {
  const id = interview?.id || interview?.uuid;
  if (!id) return;
  try {
    const blobData = await applicationsApi.downloadInterviewIcs(id);
    const blob = new Blob([blobData], { type: 'text/calendar;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jobcrest-interview-${id}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    toast.success('Calendar invite (.ics) downloaded!');
  } catch (err) {
    toast.error(err?.response?.data?.detail || 'Unable to download calendar invite.');
  }
};
