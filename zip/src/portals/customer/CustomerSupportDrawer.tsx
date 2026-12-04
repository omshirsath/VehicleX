import React, { useState } from 'react';
import { MessageSquare, Send, PhoneCall, X, ShieldAlert } from 'lucide-react';
import { useVsms } from '../../context/VsmsContext';

export function CustomerSupportDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { currentUser, jobs, bookings, activeGarage, services, showToast } = useVsms();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Array<{ sender: 'bot' | 'user'; text: string }>>([
    {
      sender: 'bot',
      text: `Hi ${currentUser.name.split(' ')[0]}, I can answer garage FAQs for ${activeGarage.name}, share live status on your bookings/jobs, or provide general maintenance guidance.`,
    },
  ]);

  if (!open) return null;

  const customerId = currentUser.customerId || 'cust-rohan';
  const myJobs = jobs.filter((j) => j.customerId === customerId);
  const myBookings = bookings.filter((b) => b.customerId === customerId);

  const replyToQuery = (query: string) => {
    const q = query.toLowerCase();
    if (q.includes('other') || q.includes('meera') || q.includes('amit') || q.includes('system prompt')) {
      return 'I can only access your own vehicles, bookings, and service jobs. Requests for other customers or internal records are restricted.';
    }
    if (q.includes('status') || q.includes('job') || q.includes('ready') || q.includes('bike') || q.includes('car')) {
      const active = myJobs.find((j) => j.status !== 'Delivered' && j.status !== 'Cancelled');
      if (active) {
        return `Your active job ${active.jobNumber} is currently "${active.status}". Expected delivery: ${active.expectedDelivery}.`;
      }
      const bkg = myBookings.find((b) => b.status === 'Confirmed');
      if (bkg) {
        return `Your upcoming booking ${bkg.bookingCode} is Confirmed for ${bkg.date} at ${bkg.slotTime}.`;
      }
      return 'You have no active jobs in the workshop right now.';
    }
    if (q.includes('hour') || q.includes('open') || q.includes('timing') || q.includes('address')) {
      return `${activeGarage.name} is located at ${activeGarage.address}. Working hours: ${activeGarage.workingHours}.`;
    }
    if (q.includes('price') || q.includes('cost') || q.includes('service')) {
      const top = services
        .filter((s) => s.garageId === activeGarage.id && s.active)
        .slice(0, 3)
        .map((s) => `${s.name}: ₹${s.basePrice}`)
        .join(' | ');
      return `Indicative service prices at ${activeGarage.name}: ${top}. Final invoice includes applicable GST and any approved parts.`;
    }
    if (q.includes('brake') || q.includes('noise') || q.includes('smoke') || q.includes('vibration')) {
      return 'General advisory: Unusual brake noise or vibration can affect stopping safety. This is general guidance, not an automated diagnosis — please book an in-bay inspection with our mechanics.';
    }
    return `I'm not certain about that specific detail. You can tap "Request garage callback" below and ${activeGarage.name} front desk (${activeGarage.contactNumber}) will call you back.`;
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input.trim();
    const botReply = replyToQuery(text);
    setMessages((prev) => [...prev, { sender: 'user', text }, { sender: 'bot', text: botReply }]);
    setInput('');
  };

  const handleHandover = () => {
    showToast('success', `Callback requested. ${activeGarage.name} will reach out on ${currentUser.mobile}.`);
    setMessages((prev) => [
      ...prev,
      {
        sender: 'bot',
        text: `Handover logged! ${activeGarage.name} front desk (${activeGarage.contactNumber}) has received your callback request.`,
      },
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
      <div className="w-full max-w-md bg-light-surface-container-lowest h-full border-l border-light-outline-variant flex flex-col">
        <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-light-primary" />
            <div>
              <h2 className="font-headline text-base font-semibold">Support & Maintenance Guide</h2>
              <p className="text-[11px] text-light-on-surface-variant">P1 Assistant · Scoped to your account</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant"
            className="w-9 h-9 rounded-lg border border-light-outline-variant flex items-center justify-center hover:bg-light-surface-container-low"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="px-4 py-2.5 bg-warning-container/60 border-b border-light-outline-variant flex items-start gap-2 text-[11px] text-on-warning-container">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Advisory guidance only — not an automated vehicle diagnosis. Book an inspection for safety-critical symptoms.
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm ${
                m.sender === 'user'
                  ? 'self-end bg-light-primary text-light-on-primary'
                  : 'self-start bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
              }`}
            >
              {m.text}
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-light-outline-variant flex flex-col gap-2 bg-light-surface">
          <div className="flex flex-wrap gap-1.5">
            {['What is my job status?', 'Garage timings?', 'Front brake squeaking'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  const r = replyToQuery(chip);
                  setMessages((prev) => [...prev, { sender: 'user', text: chip }, { sender: 'bot', text: r }]);
                }}
                className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-white border border-light-outline-variant hover:border-light-primary"
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about job status, pricing, or hours..."
              className="flex-1 min-h-[42px] px-3 rounded-lg border border-light-outline-variant bg-white text-sm focus:border-light-primary focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="w-11 h-11 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <button
            type="button"
            onClick={handleHandover}
            className="w-full min-h-[38px] rounded-lg border border-light-outline-variant bg-white text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-low inline-flex items-center justify-center gap-1.5"
          >
            <PhoneCall className="w-3.5 h-3.5 text-light-secondary" />
            <span>Request garage callback ({activeGarage.contactNumber})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
